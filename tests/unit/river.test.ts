import { describe, expect, it } from 'vitest';
import { GAME, RIVER } from '../../src/config/constants';
import { Hop, Plunge, bankDecor, castOffFactor, forestTree, owlLook, crashes, driftSpeed, inWhirlEye, waterLevel, waterPush, depthAtRow, keepOnRiver, lastBuoy, obstacleBox, pixelScale, project, steer, type RiverView } from '../../src/core/river';

const view: RiverView = { centerX: GAME.WIDTH / 2, horizonY: RIVER.HORIZON_Y, boatY: RIVER.BOAT_Y, camDist: RIVER.CAM_DIST };

describe('river projection', () => {
    it('puts the boat at its screen spot, full size', () => {
        expect(project(0, 500, 0, 500, view)).toEqual({ x: GAME.WIDTH / 2, y: RIVER.BOAT_Y, scale: 1 });
    });

    it('shrinks things ahead toward the horizon and the middle', () => {
        const near = project(100, 600, 0, 500, view)!, far = project(100, 2000, 0, 500, view)!;
        expect(far.scale).toBeLessThan(near.scale);
        expect(far.y).toBeLessThan(near.y);
        expect(far.y).toBeGreaterThan(RIVER.HORIZON_Y);
        expect(far.x - GAME.WIDTH / 2).toBeLessThan(near.x - GAME.WIDTH / 2);
    });

    it('lifts a hopping boat by its height (scaled)', () => {
        expect(project(0, 500, 20, 500, view)!.y).toBe(RIVER.BOAT_Y - 20);
        expect(project(0, 640, 20, 500, view)!.y).toBeCloseTo(RIVER.HORIZON_Y + (RIVER.BOAT_Y - RIVER.HORIZON_Y) / 2 - 10, 6);
    });

    it('does not show what is behind the eye', () => {
        expect(project(0, 500 - RIVER.CAM_DIST, 0, 500, view)).toBeNull();
    });

    it('finds the distance shown at a screen row (the inverse of the projection)', () => {
        const p = project(0, 900, 0, 500, view)!;
        expect(depthAtRow(p.y, view)).toBeCloseTo(400, 6);
    });

    it('fits the whole river at the boat on screen, with banks to spare', () => {
        expect(RIVER.WIDTH).toBeLessThan(GAME.WIDTH);
        expect(RIVER.BOAT_Y).toBeLessThan(GAME.HEIGHT);
    });
});

describe('steering', () => {
    const feel = RIVER.STEER;
    const run = (vx: number, dir: number, seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 60) vx = steer(vx, dir, 1 / 60, feel);
        return vx;
    };

    it('reaches full speed after the acceleration time and stays there', () => {
        expect(run(0, 1, feel.ACCEL_TIME - 0.05)).toBeLessThan(feel.MAX_SPEED);
        expect(run(0, 1, feel.ACCEL_TIME + 0.02)).toBe(feel.MAX_SPEED);
        expect(run(0, -1, 2)).toBe(-feel.MAX_SPEED);
    });

    it('drifts to a stop when let go, in the slowing time', () => {
        expect(run(feel.MAX_SPEED, 0, feel.DECEL_TIME - 0.05)).toBeGreaterThan(0);
        expect(run(feel.MAX_SPEED, 0, feel.DECEL_TIME + 0.02)).toBe(0);
    });

    it('stays on the water: the hull stops at a bank', () => {
        const limit = (RIVER.WIDTH - RIVER.BOAT.WIDTH) / 2;
        expect(keepOnRiver(limit + 30, 100, RIVER.WIDTH, RIVER.BOAT.WIDTH)).toEqual({ x: limit, vx: 0 });
        expect(keepOnRiver(-limit - 1, -50, RIVER.WIDTH, RIVER.BOAT.WIDTH)).toEqual({ x: -limit, vx: 0 });
        expect(keepOnRiver(-limit, 80, RIVER.WIDTH, RIVER.BOAT.WIDTH)).toEqual({ x: -limit, vx: 80 });     // steering away is free
        expect(keepOnRiver(10, 40, RIVER.WIDTH, RIVER.BOAT.WIDTH)).toEqual({ x: 10, vx: 40 });
    });
});

describe('the hop', () => {
    it('peaks at its height after the time to apex, then lands (falling faster)', () => {
        const hop = new Hop(RIVER.HOP);
        expect(hop.start()).toBe(true);
        expect(hop.start()).toBe(false);                     // not again in the air
        let peak = 0, t = 0, landedAt = 0;
        for (; t < 2; t += 1 / 240) {
            if (hop.step(1 / 240)) { landedAt = t; break; }
            peak = Math.max(peak, hop.height);
        }
        expect(peak).toBeCloseTo(RIVER.HOP.HEIGHT_PX, 0);
        expect(landedAt).toBeGreaterThan(RIVER.HOP.TIME_TO_APEX);
        expect(landedAt).toBeLessThan(2 * RIVER.HOP.TIME_TO_APEX);
        expect(hop.airborne).toBe(false);
        expect(hop.start()).toBe(true);                      // ready again
    });
});

describe('crashes', () => {
    const boat = (x: number, z: number, height = 0) => ({ x, z, width: RIVER.BOAT.WIDTH, length: RIVER.BOAT.LENGTH, height });
    const rock = obstacleBox({ type: 'rock', x: 0, z: 1000 }, RIVER)!;
    const log = obstacleBox({ type: 'log', x: 0, z: 1000, width: RIVER.WIDTH }, RIVER)!;

    it('a rock is hit when the hulls overlap across and along, and never cleared by a hop', () => {
        expect(crashes(boat(0, 1000), rock)).toBe(true);
        expect(crashes(boat(0, 1000, RIVER.HOP.HEIGHT_PX), rock)).toBe(true);
        const clearAcross = (RIVER.BOAT.WIDTH + RIVER.ROCK.WIDTH) / 2;
        expect(crashes(boat(clearAcross - 1, 1000), rock)).toBe(true);
        expect(crashes(boat(clearAcross, 1000), rock)).toBe(false);          // steered past it
        const clearAlong = (RIVER.BOAT.LENGTH + RIVER.ROCK.DEPTH) / 2;
        expect(crashes(boat(0, 1000 - clearAlong), rock)).toBe(false);       // not there yet
        expect(crashes(boat(0, 1000 + clearAlong), rock)).toBe(false);       // past it
    });

    it('a log across the river is cleared by a hop higher than the log, hit otherwise', () => {
        expect(crashes(boat(80, 1000), log)).toBe(true);
        expect(crashes(boat(80, 1000, RIVER.LOG.HEIGHT - 1), log)).toBe(true);
        expect(crashes(boat(80, 1000, RIVER.LOG.HEIGHT), log)).toBe(false);
        expect(RIVER.HOP.HEIGHT_PX).toBeGreaterThan(RIVER.LOG.HEIGHT);       // a hop can clear it
        expect(RIVER.HOP.HEIGHT_PX).toBeLessThan(RIVER.ROCK.HEIGHT);         // but not a rock
    });

    it('buoys are not obstacles; the last one passed is the checkpoint', () => {
        const things = [{ type: 'buoy' as const, x: 100, z: 600 }, { type: 'rock' as const, x: 0, z: 700 }, { type: 'buoy' as const, x: -100, z: 1200 }];
        expect(obstacleBox(things[0], RIVER)).toBeNull();
        expect(lastBuoy(things, 500)).toBeNull();
        expect(lastBuoy(things, 600)).toBe(600);
        expect(lastBuoy(things, 1199)).toBe(600);
        expect(lastBuoy(things, 5000)).toBe(1200);
    });
});

describe('pixel art scale and bank decoration', () => {
    it('snaps scales so the pixels stay square-ish', () => {
        expect(pixelScale(1, 8, 1 / 16)).toBe(1);
        expect(pixelScale(0.53, 8, 1 / 16)).toBe(0.5);
        expect(pixelScale(0.01, 8, 1 / 16)).toBe(1 / 16);
        expect(pixelScale(1.3, 8, 1 / 16)).toBe(1.5);
    });

    it('decorates every bank slot the same way every ride, with each kind at its distance from the water', () => {
        const kinds = RIVER.BANK_DECOR;
        expect(kinds.reduce((s, k) => s + k.share, 0)).toBeCloseTo(1, 6);
        const seen = new Set<string>();
        for (let k = 0; k < 400; k++) for (const side of [-1, 1]) {
            const d = bankDecor(k, side, kinds);
            expect(bankDecor(k, side, kinds)).toEqual(d);
            expect(d.offset).toBeGreaterThanOrEqual(d.kind.near);
            expect(d.offset).toBeLessThanOrEqual(d.kind.far);
            seen.add(d.kind.key);
        }
        expect(seen.size).toBe(kinds.length);
    });
});

describe('the waterfall', () => {
    const falls = { z: 3000, drop: 60 };

    it('the water is lower and faster beyond it', () => {
        expect(waterLevel(2999, falls)).toBe(0);
        expect(waterLevel(3000, falls)).toBe(-60);
        expect(waterLevel(5000, undefined)).toBe(0);
        expect(driftSpeed(2999, falls, 120, 1.5)).toBe(120);
        expect(driftSpeed(3200, falls, 120, 1.5)).toBe(180);
        expect(driftSpeed(3200, undefined, 120, 1.5)).toBe(120);
    });

    it('the boat falls the drop in the fall time, then lands once', () => {
        const p = new Plunge(600);
        p.start(60);
        expect(p.active).toBe(true);
        let t = 0, landed = 0;
        for (; t < 2; t += 1 / 240) if (p.step(1 / 240)) { landed++; break; }
        expect(t).toBeCloseTo(0.6, 1);
        expect(landed).toBe(1);
        expect(p.level).toBe(-60);
        expect(p.active).toBe(false);
        expect(p.step(1 / 60)).toBe(false);
    });
});

describe('currents and whirlpools', () => {
    const feel = RIVER.FLOW;
    const current = { type: 'current' as const, x: 0, z: 1000, length: 200, dir: -1 as const };
    const whirl = { type: 'whirlpool' as const, x: 50, z: 2000, radius: 80 };

    it('a current pushes across while the boat is in it, and steering can hold against it', () => {
        expect(waterPush({ x: 0, z: 1100, height: 0 }, [current], feel)).toBe(-feel.CURRENT);
        expect(waterPush({ x: 0, z: 999, height: 0 }, [current], feel)).toBe(0);
        expect(waterPush({ x: 0, z: 1200, height: 0 }, [current], feel)).toBe(0);
        expect(waterPush({ x: 0, z: 1100, height: 5 }, [current], feel)).toBe(0);     // in the air
        expect(RIVER.STEER.MAX_SPEED).toBeGreaterThan(feel.CURRENT);
    });

    it('a whirlpool pulls toward its eye, harder closer in; its eye is a crash', () => {
        const rim = waterPush({ x: 50 - 70, z: 2000, height: 0 }, [whirl], feel);
        const near = waterPush({ x: 50 - 20, z: 2000, height: 0 }, [whirl], feel);
        expect(rim).toBeGreaterThan(0);
        expect(near).toBeGreaterThan(rim);
        expect(waterPush({ x: 50 + 30, z: 2000, height: 0 }, [whirl], feel)).toBeLessThan(0);
        expect(waterPush({ x: 50 - 100, z: 2000, height: 0 }, [whirl], feel)).toBe(0);
        expect(inWhirlEye({ x: 50 - feel.WHIRL_EYE + 1, z: 2000, height: 0 }, [whirl], feel.WHIRL_EYE)).toBe(true);
        expect(inWhirlEye({ x: 50 - feel.WHIRL_EYE - 1, z: 2000, height: 0 }, [whirl], feel.WHIRL_EYE)).toBe(false);
        expect(inWhirlEye({ x: 50, z: 2000, height: 3 }, [whirl], feel.WHIRL_EYE)).toBe(false);
        expect(RIVER.STEER.MAX_SPEED).toBeGreaterThan(feel.WHIRL_PULL);       // can always be steered out of
    });
});

describe('the cast-off', () => {
    it('moored until the rope snaps, then smoothly up to full speed', () => {
        expect(castOffFactor(0, 1300, 1400)).toBe(0);
        expect(castOffFactor(1300, 1300, 1400)).toBe(0);
        expect(castOffFactor(2000, 1300, 1400)).toBeCloseTo(0.5, 6);
        expect(castOffFactor(2700, 1300, 1400)).toBe(1);
        expect(castOffFactor(Infinity, 1300, 1400)).toBe(1);
        expect(castOffFactor(1400, 1300, 1400)).toBeLessThan(castOffFactor(1500, 1300, 1400));
    });
});

describe('the forest behind the banks', () => {
    it('fills its rows, leaving a few gaps, each tree within its row and the same every ride', () => {
        const F = RIVER.FOREST;
        F.ROWS.forEach((row, r) => {
            let trees = 0;
            for (let k = 0; k < 400; k++) for (const side of [-1, 1]) {
                const t = forestTree(k, side, r, row, F.KINDS);
                expect(forestTree(k, side, r, row, F.KINDS)).toEqual(t);
                if (!t) continue;
                trees++;
                expect(Math.abs(t.offset - row.offset)).toBeLessThanOrEqual(row.jitter);
            }
            expect(trees / 800).toBeGreaterThan(1 - row.skip - 0.08);
        });
        expect(F.ROWS[0].offset).toBeGreaterThan(Math.max(...RIVER.BANK_DECOR.map(d => d.far)));   // a clear strip by the water
    });
});

describe('the owl', () => {
    it('looks at the boat from afar, turns its head toward the river as it passes, then looks ahead again', () => {
        const { NEAR, BEHIND } = RIVER.OWL;
        expect(owlLook(NEAR + 50, -1, NEAR, BEHIND)).toBe('front');
        expect(owlLook(NEAR - 10, -1, NEAR, BEHIND)).toBe('right');     // the left bank: the river is to its right
        expect(owlLook(0, 1, NEAR, BEHIND)).toBe('left');
        expect(owlLook(-BEHIND - 1, 1, NEAR, BEHIND)).toBe('front');
    });
});
