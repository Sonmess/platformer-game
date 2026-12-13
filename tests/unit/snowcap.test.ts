import { describe, expect, it } from 'vitest';
import { SnowCap, coastReach } from '../../src/core/snowcap';
import { SNOW_CAP } from '../../src/config/constants';

// A cap of snow on a spruce branch over the sled track (M16 step 6).
const FALL = 80;
const cap = () => new SnowCap(SNOW_CAP, 500, 200, FALL);

describe('the snow cap', () => {
    it('is set off so a sled keeping its speed gets there halfway through the pile\'s time; a slow one sets it off early', () => {
        const c = cap();
        expect(c.landsAfterS).toBeCloseTo(SNOW_CAP.SHAKE_MS / 1000 + Math.sqrt(2 * FALL / SNOW_CAP.FALL_GRAVITY), 6);
        const lead = c.aimS;
        expect(lead).toBeCloseTo(c.landsAfterS + SNOW_CAP.PILE.MS / 2000, 6);
        expect(c.triggers(500 - 300 * lead - 2, 300)).toBe(false);
        expect(c.triggers(500 - 300 * lead + 2, 300)).toBe(true);
        expect(c.triggers(500 - SNOW_CAP.MIN_SPEED * lead + 2, 20)).toBe(true);       // at a crawl: reckoned at MIN_SPEED
        expect(c.triggers(501, 300)).toBe(false);                                     // already past it
        // Slowing down (friction on the flat) or speeding up (down a slope): it reckons where the sled will be.
        expect(coastReach(200, -40, lead)).toBeCloseTo(200 * lead - 20 * lead * lead, 6);
        expect(coastReach(20, -40, 10)).toBeCloseTo(5, 6);                          // stops after 0.5 s, 5 px on
        expect(c.triggers(500 - coastReach(200, -40, lead) + 2, 200, -40)).toBe(true);
        expect(c.triggers(500 - 200 * lead + 2, 200, -40)).toBe(false);
        expect(c.triggers(500 - coastReach(200, 80, lead) + 2, 200, 80)).toBe(true);
    });

    it('a coasting sled meets the pile: on the flat (slowing) and down a slope (speeding up)', () => {
        for (const ax of [-40, 0, 90]) {
            const c = cap();
            let x = 200, v = 180;           // slowing at 40 px/s² it still gets 405 px on
            const dt = 1 / 60;
            let hit = false;
            for (let i = 0; i < 600 && c.phase !== 'gone' && !hit; i++) {
                const box = { left: x - 18, right: x, top: 200 + FALL - 14, bottom: 200 + FALL };
                if (c.triggers(x, v, ax)) c.trigger();
                c.update(dt);
                hit = c.hits(box);
                v = Math.max(0, v + ax * dt);
                x += v * dt;
            }
            expect(hit).toBe(true);
        }
    });

    it('shakes, falls, lies as a pile and is gone, at the same moments at 30 / 60 / 144 FPS', () => {
        const landAt = (fps: number) => {
            const c = cap();
            c.trigger();
            const seen: Record<string, number> = {};
            for (let i = 1; i <= fps * 3; i++) for (const p of c.update(1 / fps)) seen[p] ??= i / fps;
            return seen;
        };
        const want = cap().landsAfterS;
        for (const fps of [30, 60, 144]) {
            const seen = landAt(fps);
            expect(seen.falling).toBeGreaterThanOrEqual(SNOW_CAP.SHAKE_MS / 1000);
            expect(seen.falling).toBeLessThan(SNOW_CAP.SHAKE_MS / 1000 + 1 / fps + 1e-9);
            expect(seen.pile).toBeGreaterThanOrEqual(want);
            expect(seen.pile).toBeLessThan(want + 1 / fps + 1e-9);
            expect(seen.gone).toBeLessThan(want + SNOW_CAP.PILE.MS / 1000 + 1 / fps + 1e-9);
        }
        // A very long frame passes several phases at once, in order.
        const c = cap();
        c.trigger();
        expect(c.update(5)).toEqual(['falling', 'pile', 'gone']);
    });

    it('hits a sled under the falling lump or riding into the pile; bursts on it; hangs again after a reset', () => {
        const c = cap();
        const under = { left: 492, right: 510, top: 200 + FALL - 14, bottom: 200 + FALL };
        expect(c.hits(under)).toBe(false);                                     // hanging: nothing falls
        c.trigger();
        c.update(SNOW_CAP.SHAKE_MS / 1000 + 0.97 * cap().fallS);
        expect(c.phase).toBe('falling');
        expect(c.dropPx).toBeGreaterThan(FALL * 0.9);
        expect(c.hits(under)).toBe(true);
        expect(c.hits({ ...under, left: 520, right: 538 })).toBe(false);      // past it
        c.burstOn();
        expect(c.update(0)).toEqual(['gone']);
        expect(c.hits(under)).toBe(false);
        c.reset();
        expect(c.phase).toBe('hanging');
        c.trigger();
        c.update(cap().landsAfterS + 0.01);
        expect(c.phase).toBe('pile');
        expect(c.hits({ ...under, top: 200 + FALL - 7 })).toBe(true);         // a ducking sled still rides into the pile
        expect(c.hits({ ...under, top: 200 + FALL - 40, bottom: 200 + FALL - 8 })).toBe(false);   // jumped over it
    });
});
