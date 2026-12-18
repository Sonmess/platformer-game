import { describe, expect, it } from 'vitest';
import { CHASE } from '../../src/config/constants';
import { chuteEnd, floorAt, inChute, rockFall, rocksOf, speedAt, travelS, type Descent } from '../../src/core/descent';
import type { ChaseRoute } from '../../src/core/chase';
import route from '../../src/levels/bear.json';

// Deeper and faster (M13 step 12): the chute in the second section, the cave-in in the third, the speed and the floor
// as functions of where the cat is, the cave-in's rocks.

const D = CHASE.DESCENT, BASE = CHASE.SPEED, R = D.ROCKS;
const d: Descent = { slide: 1000, collapse: 5000 };
const at = (z: number) => speedAt(z, BASE, d, D);

describe('the speed and the floor along the tunnel', () => {
    it('before the chute: the base speed on a level floor; no descent: the same everywhere', () => {
        expect(at(0)).toBe(BASE);
        expect(at(999)).toBe(BASE);
        expect(floorAt(999, d, D)).toBe(0);
        expect(speedAt(9000, BASE, undefined, D)).toBe(BASE);
        expect(floorAt(9000, undefined, D)).toBe(0);
        expect(inChute(1200, undefined, D)).toBe(false);
    });

    it('down the chute the cat gathers speed up to PEAK as the floor drops DROP_PX; no jumping there', () => {
        const bottom = chuteEnd(d, D);
        expect(bottom).toBe(d.slide + D.SLIDE.LENGTH_PX);
        expect(inChute(d.slide, d, D)).toBe(true);
        expect(inChute(bottom - 1, d, D)).toBe(true);
        expect(inChute(bottom, d, D)).toBe(false);
        let last: number = BASE, lastFloor = 0;
        for (let z = d.slide; z < bottom; z += 10) {
            expect(at(z)).toBeGreaterThanOrEqual(last);
            expect(floorAt(z, d, D)).toBeLessThanOrEqual(lastFloor);
            last = at(z);
            lastFloor = floorAt(z, d, D);
        }
        expect(at(bottom - 0.01)).toBeCloseTo(D.SLIDE.PEAK, 0);
        expect(at(bottom)).toBeCloseTo(D.SLIDE.PEAK, 5);                     // no jump in speed at the bottom
        expect(floorAt(bottom, d, D)).toBeCloseTo(-D.SLIDE.DROP_PX, 5);
    });

    it('then it eases to MID with the floor sinking gently, and from the cave-in on to FAST on a level floor', () => {
        const bottom = chuteEnd(d, D);
        expect(at(bottom + D.RUNOUT_PX)).toBeCloseTo(D.MID, 5);
        expect(at(d.collapse - 1)).toBeCloseTo(D.MID, 5);
        expect(floorAt(d.collapse, d, D)).toBeCloseTo(-D.SLIDE.DROP_PX - D.SLOPE * (d.collapse - bottom), 5);
        expect(floorAt(d.collapse + 3000, d, D)).toBe(floorAt(d.collapse, d, D));
        expect(at(d.collapse)).toBeCloseTo(D.MID, 5);
        expect(at(d.collapse + D.RAMP_PX / 2)).toBeGreaterThan(D.MID);
        expect(at(d.collapse + D.RAMP_PX)).toBeCloseTo(D.FAST, 5);
        expect(at(d.collapse + 9000)).toBe(D.FAST);
        // Faster after each: base < MID < FAST < PEAK.
        expect(BASE).toBeLessThan(D.MID);
        expect(D.MID).toBeLessThan(D.FAST);
        expect(D.FAST).toBeLessThan(D.SLIDE.PEAK);
    });

    it('travelS adds up the time at the profile\'s speed', () => {
        expect(travelS(0, 1000, BASE, d, D)).toBeCloseTo(1000 / BASE, 5);
        const fast = d.collapse + D.RAMP_PX;
        expect(travelS(fast, fast + 3000, BASE, d, D)).toBeCloseTo(3000 / D.FAST, 5);
        const chute = travelS(d.slide, chuteEnd(d, D), BASE, d, D);
        expect(chute).toBeLessThan(D.SLIDE.LENGTH_PX / BASE);
        expect(chute).toBeGreaterThan(D.SLIDE.LENGTH_PX / D.SLIDE.PEAK);
    });
});

describe('the level and the speed profile (tools/bear-route.mjs keeps a copy)', () => {
    const r = route as ChaseRoute, desc = r.descent!;
    const time = (z: number) => travelS(0, z, BASE, desc, D);

    // Sections 1–2 shortened on 2026-12-18 (22.5 s and 24 s, was 30 s each): the run is ~1:47.
    const cps = r.things.filter(t => t.type === 'checkpoint').map(t => t.z).sort((a, b) => a - b);

    it('about 1:47; the chute 10 s into the second section, the cave-in 20 s into the third', () => {
        expect(time(r.length)).toBeGreaterThan(100);
        expect(time(r.length)).toBeLessThan(115);
        expect(time(desc.slide) - time(cps[0])).toBeCloseTo(10, 1);
        expect(time(desc.collapse) - time(cps[1])).toBeCloseTo(20, 1);
    });

    it('the sections last 22.5, 24, 30 and 30 s, as laid out at the base speed (the generator ran the same profile)', () => {
        const ends = [...cps, r.length].map(z => time(z));
        const lasts = ends.map((t, i) => t - (i ? ends[i - 1] : 0));
        for (const [i, s] of [22.5, 24, 30, 30].entries()) expect(Math.abs(lasts[i] - s), `section ${i + 1}`).toBeLessThan(0.1);
    });

    it('nothing but feathers on the chute, and a moment\'s room around it and after the cave-in', () => {
        const bottom = chuteEnd(desc, D);
        for (const t of r.things) {
            if (t.type === 'feather') continue;
            expect(t.z < desc.slide - 100 || t.z > bottom + 100, `${t.type} at ${t.z}`).toBe(true);
            expect(t.z < desc.collapse - 100 || t.z > desc.collapse + 200, `${t.type} at ${t.z}`).toBe(true);
        }
        expect(r.things.some(t => t.type === 'feather' && inChute(t.z, desc, D))).toBe(true);
    });
});

describe('the cave-in\'s rocks', () => {
    const END = 12000, half = CHASE.WIDTH / 2, rocks = rocksOf(d.collapse, END, half, R);

    it('a burst over the stretch behind the cat as the ceiling gives way, then single rocks behind it until near the end', () => {
        const burst = rocks.filter(r => r.trigger === d.collapse);
        expect(burst).toHaveLength(R.BURST);
        for (const r of burst) {
            expect(r.z).toBeLessThanOrEqual(d.collapse);
            expect(r.z).toBeGreaterThanOrEqual(d.collapse - R.BURST_PX);
            expect(r.delayMs).toBeLessThan(R.BURST_MS);
        }
        const later = rocks.filter(r => r.trigger > d.collapse);
        expect(later.length).toBeGreaterThan(10);
        for (const r of later) {
            expect(r.trigger - r.z).toBeGreaterThanOrEqual(R.BEHIND_MIN);           // it falls behind the cat
            expect(r.trigger - r.z).toBeLessThanOrEqual(R.BEHIND_MAX);
            expect(r.trigger).toBeLessThanOrEqual(END - R.STOP_PX);
        }
        for (const r of rocks) {
            expect(Math.abs(r.x)).toBeLessThanOrEqual(half * R.SPREAD);
            expect(r.size).toBeGreaterThanOrEqual(R.SIZE_MIN);
            expect(r.size).toBeLessThanOrEqual(R.SIZE_MAX);
        }
        for (let i = 1; i < rocks.length; i++) expect(rocks[i].trigger).toBeGreaterThanOrEqual(rocks[i - 1].trigger);
        expect(rocksOf(d.collapse, END, half, R)).toEqual(rocks);                  // the same every run
    });

    it('a rock waits out its delay, falls from the ceiling, lands once, raises dust, then is done', () => {
        const rock = { x: 0, z: 100, size: 1, trigger: 0, delayMs: 200 }, top = CHASE.VIEW.CEILING_PX;
        const fallMs = Math.sqrt(2 * top / R.GRAVITY) * 1000;
        expect(rockFall(100, 16, rock, top, R)).toEqual({ h: null, dust: null, done: false, landed: false });
        expect(rockFall(200, 16, rock, top, R).h).toBeCloseTo(top);
        const mid = rockFall(200 + fallMs / 2, 16, rock, top, R).h!;
        expect(mid).toBeLessThan(top);
        expect(mid).toBeGreaterThan(0);
        let landings = 0;
        for (let ms = 0; ms < 200 + fallMs + R.DUST_MS + 100; ms += 16) if (rockFall(ms, 16, rock, top, R).landed) landings++;
        expect(landings).toBe(1);
        expect(rockFall(200 + fallMs + R.DUST_MS / 2, 16, rock, top, R).dust).toBeCloseTo(0.5);
        expect(rockFall(200 + fallMs + R.DUST_MS + 1, 16, rock, top, R).done).toBe(true);
    });
});
