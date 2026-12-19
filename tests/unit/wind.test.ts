import { describe, expect, it } from 'vitest';
import { WIND } from '../../src/config/constants';
import { Gust, blowsOffVine, windDir, windPush, type WindPhase } from '../../src/core/wind';

const ON_GROUND = { airborne: false, climbing: false };

/** Runs a cat standing in the zone for `ms` at a frame rate; returns how far it was pushed and the phases in order. */
function blow (fps: number, ms: number, cat = ON_GROUND, power = 50, dir: 1 | -1 = 1)
{
    const g = new Gust(WIND);
    const step = 1000 / fps;
    let x = 0, t = 0;
    const phases: { phase: WindPhase; at: number }[] = [];
    while (t < ms) {
        const d = Math.min(step, ms - t);
        for (const phase of g.update(d)) phases.push({ phase, at: t + d });
        x += windPush(power, dir, g.strength, cat, WIND.AIR_MULT) * d / 1000;
        t += d;
    }
    return { x, phases, gust: g };
}

describe('wind (M15 step 7)', () => {
    it('cycles calm → warning → gust → fading → calm, the warning always before the gust', () => {
        const { phases } = blow(60, 2 * new Gust(WIND).cycleMs + 1);
        expect(phases.map(p => p.phase)).toEqual(['warning', 'gust', 'fading', 'calm', 'warning', 'gust', 'fading', 'calm']);
        expect(Math.abs(phases[0].at - WIND.CALM_MS)).toBeLessThanOrEqual(1000 / 60);     // within a frame
        expect(Math.abs(phases[1].at - phases[0].at - WIND.WARN_MS)).toBeLessThanOrEqual(1000 / 60);
        expect(WIND.WARN_MS).toBeGreaterThan(500);          // time to react
    });

    it('blows only in the gust and while it fades: rising, full, dying away', () => {
        const g = new Gust(WIND);
        expect(g.strength).toBe(0);
        g.update(WIND.CALM_MS + WIND.WARN_MS / 2);
        expect(g.phase).toBe('warning');
        expect(g.strength).toBe(0);
        expect(g.warning).toBeCloseTo(0.5);
        g.update(WIND.WARN_MS / 2 + WIND.RISE_MS / 2);
        expect(g.phase).toBe('gust');
        expect(g.strength).toBeCloseTo(0.5);
        g.update(WIND.RISE_MS);
        expect(g.strength).toBe(1);
        g.update(WIND.GUST_MS - 1.5 * WIND.RISE_MS + WIND.FADE_MS / 2);
        expect(g.phase).toBe('fading');
        expect(g.strength).toBeCloseTo(0.5);
    });

    it('pushes along the wind, harder in the air, never a climbing cat', () => {
        expect(windPush(50, 1, 1, ON_GROUND, WIND.AIR_MULT)).toBe(50);
        expect(windPush(50, -1, 1, ON_GROUND, WIND.AIR_MULT)).toBe(-50);
        expect(windPush(50, -1, 1, { airborne: true, climbing: false }, WIND.AIR_MULT)).toBe(-50 * WIND.AIR_MULT);
        expect(WIND.AIR_MULT).toBeGreaterThan(1);
        expect(windPush(50, 1, 1, { airborne: false, climbing: true }, WIND.AIR_MULT)).toBe(0);
        expect(windPush(50, 1, 1, { airborne: true, climbing: true }, WIND.AIR_MULT)).toBe(0);
        expect(windPush(50, 1, 0, ON_GROUND, WIND.AIR_MULT)).toBe(0);
    });

    it('comes out the same at every frame rate (phases and how far the cat is pushed)', () => {
        const ms = 3 * new Gust(WIND).cycleMs + 1;
        const runs = [30, 60, 144].map(fps => blow(fps, ms));
        for (const r of runs) {
            expect(r.phases.map(p => p.phase)).toEqual(runs[1].phases.map(p => p.phase));
            expect(r.x).toBeCloseTo(runs[1].x, 0);
            expect(r.gust.phase).toBe(runs[1].gust.phase);
            expect(r.gust.elapsedMs).toBeCloseTo(runs[1].gust.elapsedMs, 6);
        }
        // One cycle's push = power × (the rise and fall ramps half, the rest whole).
        const expected = 3 * 50 * (WIND.GUST_MS - WIND.RISE_MS / 2 + WIND.FADE_MS / 2) / 1000;
        expect(runs[1].x).toBeCloseTo(expected, 0);
        // A long frame (a hitch) skips nothing: every phase is still entered, in order.
        const g = new Gust(WIND);
        expect(g.update(new Gust(WIND).cycleMs)).toEqual(['warning', 'gust', 'fading', 'calm']);
    });

    it('a zone may start part-way into its cycle', () => {
        const g = new Gust(WIND, WIND.CALM_MS + 10);
        expect(g.phase).toBe('warning');
        expect(g.elapsedMs).toBeCloseTo(10);
    });

    it('reads Tiled’s dir property', () => {
        expect(windDir('left')).toBe(-1);
        expect(windDir(-1)).toBe(-1);
        expect(windDir('right')).toBe(1);
        expect(windDir(undefined)).toBe(1);
    });

    it('a strong gust tears a climbing cat off a vine, never off a trunk; the warning and a weak gust do not (2026-12-18)', () => {
        const t = WIND.VINE.BLOW_OFF;
        expect(t).toBeGreaterThan(0);
        expect(t).toBeLessThan(1);
        expect(blowsOffVine('vine', 1, t)).toBe(true);
        expect(blowsOffVine('vine', t, t)).toBe(true);
        expect(blowsOffVine('vine', t - 0.01, t)).toBe(false);
        expect(blowsOffVine('trunk', 1, t)).toBe(false);
        expect(blowsOffVine(null, 1, t)).toBe(false);
        const g = new Gust(WIND);
        g.update(WIND.CALM_MS + WIND.WARN_MS - 1);                     // the end of the warning: still holding
        expect(g.phase).toBe('warning');
        expect(blowsOffVine('vine', g.strength, t)).toBe(false);
        g.update(WIND.RISE_MS);                                        // the gust at full strength: off
        expect(blowsOffVine('vine', g.strength, t)).toBe(true);
        expect(WIND.VINE.KICK_SPEED).toBeGreaterThan(0);
    });
});
