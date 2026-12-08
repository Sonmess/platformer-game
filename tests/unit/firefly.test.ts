import { describe, expect, it } from 'vitest';
import { FIREFLY, NIGHT } from '../../src/config/constants';
import { Firefly, FlightPath, flashScale, pathNear, springStep, type CatView } from '../../src/core/firefly';

// The firefly of the deep woods (M14 step 4): it follows the cat on a spring, flashes on the meow, and scouts a path
// ahead when the cat stands still.

const cat = (x: number, still = false, dir: 1 | -1 = 1): CatView => ({ x, y: 200, dir, still });
const run = (f: Firefly, ms: number, c: CatView | ((t: number) => CatView), step = 1000 / 60) => {
    const events: string[] = [];
    for (let t = 0; t < ms; t += step) {
        const e = f.update(step, typeof c === 'function' ? c(t) : c);
        if (e) events.push(e);
    }
    return events;
};

describe('the spring it follows on', () => {
    it('closes 90 % of a gap from rest in the catch-up time, never overshooting, at any frame rate', () => {
        const at = (dt: number) => {
            let p = 0, v = 0, max = 0;
            for (let t = 0; t < 0.55 - 1e-9; t += dt) { [p, v] = springStep(p, v, 100, FIREFLY.FOLLOW.OMEGA, dt); max = Math.max(max, p); }
            return { p, max };
        };
        const a = at(1 / 60), b = at(1 / 144), c = at(1 / 30);
        expect(a.p).toBeCloseTo(90, 0);
        expect(Math.abs(a.p - b.p)).toBeLessThan(1.5);
        expect(Math.abs(a.p - c.p)).toBeLessThan(1.5);
        expect(Math.max(a.max, b.max, c.max)).toBeLessThanOrEqual(100);
    });
});

describe('following the cat', () => {
    it('starts at its spot ahead of and above the cat, and catches up after the cat moves away', () => {
        const f = new Firefly(cat(100), [], FIREFLY);
        expect(f.x).toBe(100 + FIREFLY.FOLLOW.AHEAD_PX);
        expect(f.y).toBe(200 - FIREFLY.FOLLOW.ABOVE_PX);
        run(f, 2000, cat(400, true, -1));
        const home = f.home(cat(400, true, -1));
        expect(Math.hypot(f.x - home.x, f.y - home.y)).toBeLessThan(FIREFLY.WEAVE.X_PX + FIREFLY.WEAVE.Y_PX + 1);
        expect(f.phase).toBe('following');
    });

    it('lags behind a running cat and weaves (it is not glued to its spot)', () => {
        const f = new Firefly(cat(0), [], FIREFLY);
        const speed = 130;
        let lagSum = 0, n = 0, ys = new Set<number>();
        for (let t = 0; t < 3000; t += 1000 / 60) {
            const c = cat(speed * t / 1000);
            f.update(1000 / 60, c);
            if (t > 1500) { lagSum += f.home(c).x - f.x; n++; ys.add(Math.round(f.y)); }
        }
        expect(lagSum / n).toBeGreaterThan(15);                 // ≈ 2·speed/ω behind its spot
        expect(ys.size).toBeGreaterThan(4);
    });
});

describe('the flash (meow)', () => {
    const F = FIREFLY.FLASH;
    it('swells to SCALE fast, holds, and eases back to 1', () => {
        expect(flashScale(-1, F)).toBe(1);
        expect(flashScale(0, F)).toBe(1);
        expect(flashScale(F.RISE_MS, F)).toBe(F.SCALE);
        expect(flashScale(F.RISE_MS + F.HOLD_MS - 1, F)).toBe(F.SCALE);
        expect(flashScale(F.RISE_MS + F.HOLD_MS + F.FALL_MS / 2, F)).toBeCloseTo(1 + (F.SCALE - 1) / 2, 5);
        expect(flashScale(F.RISE_MS + F.HOLD_MS + F.FALL_MS, F)).toBe(1);
        let last = Infinity;
        for (let ms = F.RISE_MS + F.HOLD_MS; ms <= F.RISE_MS + F.HOLD_MS + F.FALL_MS; ms += 10) {
            expect(flashScale(ms, F)).toBeLessThanOrEqual(last);
            last = flashScale(ms, F);
        }
    });

    it('makes the light bigger for a while, then it is back; the flash fits the baked light', () => {
        const f = new Firefly(cat(0), [], FIREFLY);
        const base = FIREFLY.LIGHT.RADIUS_PX * (1 + FIREFLY.LIGHT.PULSE);
        expect(f.radius).toBeLessThanOrEqual(base);
        f.flash();
        expect(f.flashing).toBe(true);
        run(f, F.RISE_MS + 50, cat(0));
        expect(f.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * F.SCALE * (1 - FIREFLY.LIGHT.PULSE) - 0.01);
        run(f, F.HOLD_MS + F.FALL_MS, cat(0));
        expect(f.flashing).toBe(false);
        expect(f.radius).toBeLessThanOrEqual(base);
        expect(FIREFLY.LIGHT.RADIUS_PX * F.SCALE * (1 + FIREFLY.LIGHT.PULSE)).toBeLessThanOrEqual(NIGHT.LIGHT_TEX.RADIUS_PX);
    });
});

describe('scouting ahead', () => {
    const path = new FlightPath([{ x: 300, y: 180 }, { x: 400, y: 180 }, { x: 400, y: 100 }]);

    it('a path knows its length and the point along it', () => {
        expect(path.length).toBe(180);
        expect(path.pointAt(50)).toEqual({ x: 350, y: 180 });
        expect(path.pointAt(140)).toEqual({ x: 400, y: 140 });
        expect(path.pointAt(-5)).toEqual({ x: 300, y: 180 });
        expect(path.pointAt(999)).toEqual({ x: 400, y: 100 });
        expect(pathNear([path], 250, 200, FIREFLY.SCOUT.REACH_PX)).toBe(0);
        expect(pathNear([path], 100, 200, FIREFLY.SCOUT.REACH_PX)).toBe(-1);
    });

    it('once the cat stands still near a path, flies it out, hovers, comes back and follows again', () => {
        const S = FIREFLY.SCOUT;
        const f = new Firefly(cat(260), [path], FIREFLY);
        expect(run(f, S.IDLE_MS - 100, cat(260, true))).toEqual([]);
        expect(f.phase).toBe('following');
        expect(run(f, 200, cat(260, true))).toEqual(['scout']);
        expect(f.path).toBe(0);
        run(f, path.length / S.SPEED_PX_S * 1000 + 600, cat(260, true));
        expect(f.phase).toBe('hover');
        expect(Math.hypot(f.x - 400, f.y - 100)).toBeLessThan(12);           // at the far end (it weaves)
        const back = run(f, S.HOVER_MS + path.length / S.SPEED_PX_S * 1000 + 200, cat(260, true));
        expect(back).toEqual(['home']);
        expect(f.phase).toBe('following');
        // The cat still stands: it does not go again until the cat has moved.
        expect(run(f, 3000, cat(260, true))).toEqual([]);
        run(f, 100, cat(262));
        expect(run(f, S.IDLE_MS + 100, cat(262, true))).toEqual(['scout']);
    });

    it('the cat moving calls it home at once; no path near = no scouting', () => {
        const f = new Firefly(cat(260), [path], FIREFLY);
        run(f, FIREFLY.SCOUT.IDLE_MS + 300, cat(260, true));
        expect(f.phase).toBe('out');
        expect(run(f, 20, cat(265))).toEqual(['home']);
        expect(f.phase).toBe('following');
        const far = new Firefly(cat(0), [path], FIREFLY);
        expect(run(far, 5000, cat(0, true))).toEqual([]);
    });

    it('snapTo puts it back by the cat, following', () => {
        const f = new Firefly(cat(260), [path], FIREFLY);
        run(f, FIREFLY.SCOUT.IDLE_MS + 1000, cat(260, true));
        f.snapTo(cat(50));
        expect(f.phase).toBe('following');
        expect(f.x).toBe(50 + FIREFLY.FOLLOW.AHEAD_PX);
        expect(f.path).toBe(-1);
    });
});

describe('the firefly caught in the web (M14 step 10)', () => {
    const cat = (x: number, still = false) => ({ x, y: 200, dir: 1 as const, still });
    const web = { x: 150, y: 170 };

    it('hangs in the web struggling, a little light, no flash, no douse, no scouting; a respawn leaves it there', () => {
        const f = new Firefly(cat(80), [new FlightPath([{ x: 80, y: 180 }, { x: 300, y: 100 }])], FIREFLY);
        f.catchAt(web);
        expect(f.caught).toBe(true);
        expect(f.phase).toBe('caught');
        const xs = new Set<number>();
        for (let t = 0; t < 3000; t += 16) { expect(f.update(16, cat(80, true))).toBeNull(); xs.add(f.x); expect(f.y).toBe(web.y); }
        expect([...xs].every(x => Math.abs(x - web.x) <= FIREFLY.CAUGHT.STRUGGLE_PX)).toBe(true);
        expect(xs.size).toBeGreaterThan(1);                                       // it twitches
        expect(f.radius).toBeLessThan(FIREFLY.LIGHT.RADIUS_PX * FIREFLY.CAUGHT.LIGHT_SHARE * (1 + FIREFLY.LIGHT.PULSE) + 1e-9);
        expect(f.radius).toBeGreaterThan(0);
        expect(f.flash()).toBe(false);
        f.douse();
        expect(f.dark).toBe(false);
        f.snapTo(cat(400));
        expect(f.caught).toBe(true);
        expect(Math.abs(f.x - web.x)).toBeLessThanOrEqual(FIREFLY.CAUGHT.STRUGGLE_PX);
    });

    it('free() lets it go: it flies from the web to the cat and lights fully; then it flashes', () => {
        const f = new Firefly(cat(80), [], FIREFLY);
        f.catchAt(web);
        expect(f.free()).toBe(true);
        expect(f.free()).toBe(false);
        expect(f.caught).toBe(false);
        expect(f.phase).toBe('following');
        for (let t = 0; t < 1500; t += 16) f.update(16, cat(80));
        expect(Math.hypot(f.x - (80 + FIREFLY.FOLLOW.AHEAD_PX), f.y - (200 - FIREFLY.FOLLOW.ABOVE_PX))).toBeLessThan(FIREFLY.WEAVE.X_PX + FIREFLY.WEAVE.Y_PX + 1);
        expect(f.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * (1 - FIREFLY.LIGHT.PULSE) - 1e-9);
        expect(f.flash()).toBe(true);
    });
});

describe('the firefly stunned by the scene\'s toad, and perched on the lantern (M14 step 11)', () => {
    it('stun(): dark until wake(), through a douse and a respawn; wake() relights it', () => {
        const f = new Firefly(cat(80), [], FIREFLY);
        f.stun();
        expect(f.dark).toBe(true);
        expect(f.stunnedNow).toBe(true);
        expect(run(f, FIREFLY.DOUSE.DARK_MS * 3, cat(80))).not.toContain('relight');
        expect(f.dark).toBe(true);
        expect(f.flash()).toBe(false);
        f.douse();
        f.snapTo(cat(300));
        expect(f.dark).toBe(true);                                                  // a respawn keeps it dark
        expect(f.wake()).toBe(true);
        expect(f.wake()).toBe(false);
        expect(run(f, 50, cat(300))).toContain('relight');
        expect(f.dark).toBe(false);
        run(f, FIREFLY.DOUSE.RELIGHT_MS + 50, cat(300));
        expect(f.radius).toBeGreaterThan(FIREFLY.LIGHT.RADIUS_PX * (1 - FIREFLY.LIGHT.PULSE) - 1e-9);
    });

    it('the farewell (M15): off the lantern to the cat, then home to its swarm, fading, and gone for good', () => {
        const f = new Firefly(cat(80), [], FIREFLY);
        const lantern = { x: 10, y: 150 };
        f.perchAt(lantern);
        expect(f.unperch()).toBe(true);
        expect(f.unperch()).toBe(false);
        expect(f.phase).toBe('following');
        run(f, 1500, cat(80, true));
        expect(Math.abs(f.x - f.home(cat(80)).x)).toBeLessThan(FIREFLY.WEAVE.X_PX + 2);     // by the cat
        const home = { x: -100, y: 0 };
        f.leave(home);
        expect(f.phase).toBe('leaving');
        expect(f.fade).toBe(1);
        expect(f.flash()).toBe(false);
        run(f, FIREFLY.LEAVE.MS * 0.75, cat(80));
        expect(f.x).toBeLessThan(40);                                                       // on its way back over the water
        expect(f.fade).toBeGreaterThan(0);
        expect(f.fade).toBeLessThan(1);
        run(f, FIREFLY.LEAVE.MS * 0.3, cat(80));
        expect(f.gone).toBe(true);
        expect(f.fade).toBe(0);
        expect(f.radius).toBe(0);
        f.snapTo(cat(300));                                                                 // a respawn does not bring it back
        expect(f.gone).toBe(true);
        expect(run(f, 500, cat(300))).toEqual([]);
    });

    it('leave(…, skipped): gone at once (a skipped scene, a level started without it)', () => {
        const f = new Firefly(cat(80), [], FIREFLY);
        f.leave({ x: f.x, y: f.y }, true);
        expect(f.gone).toBe(true);
        expect(f.fade).toBe(0);
    });

    it('perchAt(): it flies to the spot and stays there lit, whatever the cat does', () => {
        const f = new Firefly(cat(80), [], FIREFLY);
        f.stun();
        const lantern = { x: 400, y: 150 };
        f.perchAt(lantern);
        expect(f.phase).toBe('perched');
        run(f, 2000, t => cat(80 + t / 10));
        expect(f.x).toBeCloseTo(lantern.x, 0);
        expect(f.y).toBeCloseTo(lantern.y, 0);
        expect(f.dark).toBe(false);
        f.snapTo(cat(0));
        expect(f.x).toBeCloseTo(lantern.x, 0);
    });
});
