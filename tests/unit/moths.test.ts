import { describe, expect, it } from 'vitest';
import { MOTHS, PLAYER_FEEL } from '../../src/config/constants';
import { MothSwarm } from '../../src/core/moths';

// A swarm of moths (M14 step 8): they come to the firefly near their spot, crowd it (its light dims), scatter on its
// flash, give up when it leaves their leash; reset() brings them back.

const home = { x: 500, y: 150 };
const step = 1000 / 60;
const run = (s: MothSwarm, ms: number, ff: { x: number; y: number } | null) => {
    const out: string[] = [];
    for (let t = 0; t < ms; t += step) { const e = s.update(step, ff); if (e) out.push(e); }
    return out;
};

describe('a swarm of moths', () => {
    it('flutters at home until the lit firefly comes near, then crowds it and its light dims to 1 − SHARE', () => {
        const s = new MothSwarm(home, MOTHS);
        expect(s.lightFactor).toBe(1);
        expect(s.moths()).toHaveLength(MOTHS.COUNT);
        expect(run(s, 1000, { x: home.x + MOTHS.NOTICE_PX + 5, y: home.y })).toEqual([]);
        expect(run(s, 1000, null)).toEqual([]);
        const ff = { x: home.x + 40, y: home.y + 30 };
        expect(run(s, step, ff)).toEqual(['swarm']);
        run(s, 400 + MOTHS.DIM.MS, ff);
        expect(s.center).toEqual(ff);
        expect(s.dim).toBe(1);
        expect(s.lightFactor).toBeCloseTo(1 - MOTHS.DIM.SHARE, 10);
        for (const m of s.moths()) expect(Math.hypot(m.x - ff.x, m.y - ff.y)).toBeLessThanOrEqual(MOTHS.ORBIT.PX + 0.01);
    });

    it('keeps up with a firefly by a running cat, within its leash', () => {
        const s = new MothSwarm(home, MOTHS);
        let x = home.x - 30;
        s.update(step, { x, y: home.y });
        for (let t = 0; t < 600; t += step) { x += PLAYER_FEEL.runSpeed * step / 1000; s.update(step, { x, y: home.y }); }
        expect(Math.abs(s.center.x - x)).toBeLessThan(MOTHS.CLOSE_PX);
    });

    it('the flash scatters them (fading out), the light comes back over DIM.MS; they stay gone until reset()', () => {
        const s = new MothSwarm(home, MOTHS);
        const ff = { x: home.x + 20, y: home.y };
        run(s, 1500, ff);
        expect(s.flash({ x: ff.x + MOTHS.SCATTER.REACH_PX + 10, y: ff.y })).toBe(false);      // too far
        expect(s.flash(ff)).toBe(true);
        expect(s.phase).toBe('scattering');
        run(s, MOTHS.SCATTER.MS / 2, ff);
        const half = s.moths();
        expect(half[0].alpha).toBeCloseTo(0.5, 1);
        expect(Math.hypot(half[0].x - s.center.x, half[0].y - s.center.y)).toBeGreaterThan(MOTHS.ORBIT.PX);
        run(s, MOTHS.SCATTER.MS / 2 + MOTHS.DIM.MS, ff);
        expect(s.phase).toBe('gone');
        expect(s.moths()).toEqual([]);
        expect(s.lightFactor).toBe(1);
        expect(run(s, 2000, ff)).toEqual([]);
        expect(s.flash(ff)).toBe(false);
        s.reset();
        expect(s.phase).toBe('idle');
        expect(s.center).toEqual(home);
        expect(run(s, step, ff)).toEqual(['swarm']);
    });

    it('gives up and goes home when the firefly leaves the leash or goes dark; the light comes back', () => {
        const s = new MothSwarm(home, MOTHS);
        run(s, 1500, { x: home.x + 20, y: home.y });
        expect(s.dim).toBe(1);
        const events = run(s, 2000, { x: home.x + MOTHS.LEASH_PX + 40, y: home.y });
        expect(events).toEqual(['home']);
        expect(s.phase).toBe('idle');
        expect(s.dim).toBe(0);
        run(s, step, { x: home.x + 20, y: home.y });
        run(s, 1500, { x: home.x + 20, y: home.y });
        expect(run(s, 2000, null)).toEqual(['home']);
        expect(s.flash({ x: home.x, y: home.y })).toBe(false);                               // nothing to scatter at home
    });
});
