import { describe, expect, it } from 'vitest';
import { FIREFLY, TOAD } from '../../src/config/constants';
import { Firefly } from '../../src/core/firefly';
import { ToadTongue } from '../../src/core/toad';

// The toad of the deep woods (M14 step 6): it aims at the firefly near its mouth, puffs up, shoots its tongue; a catch
// douses the firefly, which relights after a while.

const mouth = { x: 100, y: 200 };
const step = 1000 / 60;
const run = (t: ToadTongue, ms: number, ff: { x: number; y: number } | null) => {
    const out: string[] = [];
    for (let s = 0; s < ms; s += step) { const e = t.update(step, mouth, ff); if (e) out.push(e); }
    return out;
};

describe('the toad\'s tongue', () => {
    it('aims at a firefly within reach, warns for AIM_MS, then shoots and catches one that stayed', () => {
        const t = new ToadTongue(TOAD);
        expect(run(t, 500, { x: 100 + TOAD.REACH_PX + 5, y: 200 })).toEqual([]);           // out of reach
        const ff = { x: 140, y: 180 };
        expect(run(t, step, ff)).toEqual(['aim']);
        expect(t.phase).toBe('aiming');
        expect(t.target).toEqual(ff);
        expect(t.reach).toBe(0);
        expect(run(t, TOAD.AIM_MS - 2 * step, ff)).toEqual([]);
        const shot = run(t, TOAD.SHOOT_MS + 4 * step, ff);
        expect(shot).toEqual(['shoot', 'hit']);
        expect(t.phase).toBe('retracting');
        let back = 0;
        while (t.phase !== 'sitting') { t.update(step, mouth, ff); back += step; }
        expect(back).toBeLessThanOrEqual(TOAD.RETRACT_MS + step);
        // It rests before it can aim again.
        expect(run(t, TOAD.REST_MS - 3 * step, ff)).toEqual([]);
        expect(run(t, 6 * step, ff)).toEqual(['aim']);
    });

    it('follows the firefly while it aims and shoots where it is then; one that moves after the shot is missed', () => {
        const t = new ToadTongue(TOAD);
        run(t, step, { x: 140, y: 200 });
        expect(t.phase).toBe('aiming');
        run(t, TOAD.AIM_MS / 2, { x: 130, y: 170 });
        expect(t.target).toEqual({ x: 130, y: 170 });
        while (t.phase === 'aiming') t.update(step, mouth, { x: 130, y: 170 });
        expect(t.phase).toBe('shooting');
        let maxReach = 0;
        const events: string[] = [];
        for (let s = 0; s < TOAD.SHOOT_MS + TOAD.RETRACT_MS + 100; s += step) {
            const e = t.update(step, mouth, { x: 130, y: 145 });        // up and away, still near
            if (e) events.push(e);
            maxReach = Math.max(maxReach, t.reach);
            if (t.phase === 'shooting' && t.reach === 1) expect(t.tip(mouth)).toEqual({ x: 130, y: 170 });
        }
        expect(events).toEqual([]);
        expect(maxReach).toBe(1);
        expect(t.phase).toBe('sitting');
    });

    it('a firefly that leaves its reach while it aims gets away: no shot', () => {
        const t = new ToadTongue(TOAD);
        run(t, step, { x: 140, y: 200 });
        expect(run(t, TOAD.AIM_MS + 200, { x: 100 + TOAD.REACH_PX + 20, y: 200 })).toEqual([]);
        expect(t.phase).toBe('sitting');
        expect(t.target).toBeNull();
    });

    it('stop() (a meow): aiming ends without a shot, a tongue half out comes back from where it is', () => {
        const t = new ToadTongue(TOAD);
        run(t, step, { x: 140, y: 200 });
        t.stop();
        expect(t.phase).toBe('sitting');
        expect(run(t, TOAD.AIM_MS + 100, null)).toEqual([]);
        const u = new ToadTongue(TOAD);
        expect(run(u, step, { x: 140, y: 200 })).toEqual(['aim']);
        while (u.phase === 'aiming') u.update(step, mouth, { x: 140, y: 200 });
        run(u, TOAD.SHOOT_MS / 2, { x: 140, y: 150 });                  // moved off the tongue's way
        expect(u.phase).toBe('shooting');
        const half = u.reach;
        u.stop();
        expect(u.phase).toBe('retracting');
        expect(u.reach).toBeCloseTo(half, 5);
        run(u, TOAD.RETRACT_MS + step, null);
        expect(u.phase).toBe('sitting');
    });

    it('no firefly to catch (none, or dark): it just sits; reset() puts it back', () => {
        const t = new ToadTongue(TOAD);
        expect(run(t, 3000, null)).toEqual([]);
        run(t, step, { x: 120, y: 200 });
        t.reset();
        expect(t.phase).toBe('sitting');
        expect(t.target).toBeNull();
    });
});

describe('a doused firefly', () => {
    const cat = { x: 0, y: 200, dir: 1 as const, still: false };
    it('has no light and does not flash while dark, then its light eases back over RELIGHT_MS', () => {
        const f = new Firefly(cat, [], FIREFLY);
        f.douse();
        expect(f.dark).toBe(true);
        expect(f.radius).toBe(0);
        expect(f.flash()).toBe(false);
        expect(f.flashing).toBe(false);
        const events: string[] = [];
        for (let s = 0; s < FIREFLY.DOUSE.DARK_MS + step; s += step) { const e = f.update(step, cat); if (e) events.push(e); }
        expect(events).toEqual(['relight']);
        expect(f.dark).toBe(false);
        expect(f.radius).toBeLessThan(FIREFLY.LIGHT.RADIUS_PX / 2);
        for (let s = 0; s < FIREFLY.DOUSE.RELIGHT_MS; s += step) f.update(step, cat);
        expect(f.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * (1 - FIREFLY.LIGHT.PULSE) - 0.01);
        expect(f.flash()).toBe(true);
    });

    it('a douse ends a scouting trip; snapTo (a respawn) relights it at once', () => {
        const f = new Firefly(cat, [], FIREFLY);
        f.douse();
        f.snapTo(cat);
        expect(f.dark).toBe(false);
        expect(f.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * (1 - FIREFLY.LIGHT.PULSE) - 0.01);
    });
});
