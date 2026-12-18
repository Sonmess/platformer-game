import { describe, expect, it } from 'vitest';
import { CHASE, GAME } from '../../src/config/constants';
import { aheadAtRow, camDistFor, chaseObstacle, featherReach, mix, moonLight, wallCrystal, chaseProject, fallTimeS, fogKeep, hits, overCrack, runProgress, shade, stalactiteTrigger, under, type CatBox, type ChaseView } from '../../src/core/chase';
import { Hop } from '../../src/core/river';
import route from '../../src/levels/bear.json';
import type { ChaseRoute } from '../../src/core/chase';
import { StalactiteLife } from '../../src/core/stalactite';
import { travelS } from '../../src/core/descent';

const V = CHASE.VIEW;
const view: ChaseView = {
    centerX: GAME.WIDTH / 2, horizonY: V.HORIZON_Y, catY: V.CAT_Y,
    camDist: camDistFor(CHASE.SPEED, V.REACTION_S, V.HORIZON_Y, V.CAT_Y, GAME.HEIGHT)
};

describe('the run seen from in front of the cat (M13 step 2)', () => {
    it('the cat\'s own spot is at its feet row, true size; across is across', () => {
        expect(chaseProject(0, 500, 0, 500, view)).toEqual({ x: GAME.WIDTH / 2, y: V.CAT_Y, scale: 1 });
        expect(chaseProject(30, 500, 0, 500, view)!.x).toBe(GAME.WIDTH / 2 + 30);
        expect(chaseProject(0, 500, 10, 500, view)!.y).toBe(V.CAT_Y - 10);       // up is up
    });

    it('behind the cat is smaller and higher (toward the vanishing point); ahead is bigger and lower', () => {
        const behind = chaseProject(0, 300, 0, 500, view)!, ahead = chaseProject(0, 700, 0, 500, view)!;
        expect(behind.scale).toBeLessThan(1);
        expect(behind.y).toBeLessThan(V.CAT_Y);
        expect(behind.y).toBeGreaterThan(V.HORIZON_Y);
        expect(ahead.scale).toBeGreaterThan(1);
        expect(ahead.y).toBeGreaterThan(V.CAT_Y);
        expect(chaseProject(0, 500 + view.camDist + 1, 0, 500, view)).toBeNull();  // behind the eye
        expect(chaseProject(0, -1e9, 0, 500, view)!.y).toBeCloseTo(V.HORIZON_Y, 3);
    });

    it('the camera distance gives the reaction time: the floor at the bottom edge is that far ahead', () => {
        expect(aheadAtRow(GAME.HEIGHT, view)).toBeCloseTo(CHASE.SPEED * V.REACTION_S, 6);
        expect(aheadAtRow(V.CAT_Y, view)).toBeCloseTo(0, 6);
        expect(aheadAtRow(V.CAT_Y - 20, view)).toBeLessThan(0);                    // above the cat: behind it
        const p = chaseProject(0, 500 + CHASE.SPEED * V.REACTION_S, 0, 500, view)!;
        expect(p.y).toBeCloseTo(GAME.HEIGHT, 6);
    });

    it('the floor streams away: a fixed spot climbs toward the vanishing point as the cat runs on', () => {
        const at = (catZ: number) => chaseProject(0, 800, 0, catZ, view)!.y;
        expect(at(700)).toBeLessThan(at(600));
        expect(at(900)).toBeLessThan(at(800));
    });

    it('progress, fog and shading', () => {
        expect([runProgress(-5, 100), runProgress(50, 100), runProgress(200, 100)]).toEqual([0, 0.5, 1]);
        expect(fogKeep(0, 1000, 0.25)).toBe(1);
        expect(fogKeep(-50, 1000, 0.25)).toBe(1);                                   // ahead of the cat: no fog
        expect(fogKeep(1000, 1000, 0.25)).toBe(0.25);
        expect(fogKeep(500, 1000, 0.25)).toBeCloseTo(0.625, 6);
        expect(shade(0x804020, 1)).toBe(0x804020);
        expect(shade(0x804020, 0.5)).toBe(0x402010);
        expect(shade(0xffffff, 0)).toBe(0);
    });
});

describe('obstacles in the tunnel (M13 step 4)', () => {
    const O = CHASE.OBSTACLE, C = CHASE.CAT;
    const cat = (x: number, z: number, height = 0): CatBox => ({ x, z, width: C.WIDTH, length: C.LENGTH, height });
    /** How far the cat gets along the tunnel during one jump at `speed`. */
    const jumpReach = (speed: number) => {
        const hop = new Hop(CHASE.HOP);
        hop.start();
        let t = 0;
        while (!hop.step(1 / 240)) t += 1 / 240;
        return speed * t;
    };

    it('a boulder is too tall to jump: only going round it misses it', () => {
        const b = chaseObstacle({ type: 'boulder', x: 0, z: 500 }, O)!;
        expect(b.height).toBeGreaterThan(CHASE.HOP.HEIGHT_PX);
        expect(hits(cat(0, 500, CHASE.HOP.HEIGHT_PX), b)).toBe(true);
        expect(hits(cat((O.BOULDER.WIDTH + C.WIDTH) / 2 + 1, 500), b)).toBe(false);
        expect(hits(cat(0, 500 + (O.BOULDER.DEPTH + C.LENGTH) / 2 + 1), b)).toBe(false);
    });

    it('pebbles and a root trip the cat on the floor; a jump clears them', () => {
        for (const t of [{ type: 'pebbles' as const, x: 20, z: 300, width: 80 }, { type: 'root' as const, x: 0, z: 300, width: CHASE.WIDTH }]) {
            const o = chaseObstacle(t, O)!;
            expect(o.height).toBeLessThan(CHASE.HOP.HEIGHT_PX);
            expect(o.width).toBe(t.width);
            expect(hits(cat(t.x, 300), o)).toBe(true);
            expect(hits(cat(t.x, 300, o.height), o)).toBe(false);
        }
        expect(chaseObstacle({ type: 'crack', z: 10 }, O)).toBeNull();
    });

    it('a crack swallows a cat on the floor over it, not one in the air; one jump clears it, even mid-stumble', () => {
        const D = CHASE.CRACK.DEPTH;
        expect(overCrack({ z: 700, height: 0 }, 700, D)).toBe(true);
        expect(overCrack({ z: 700 - D / 2 + 1, height: 0 }, 700, D)).toBe(true);
        expect(overCrack({ z: 700 - D / 2, height: 0 }, 700, D)).toBe(false);
        expect(overCrack({ z: 700, height: 2 }, 700, D)).toBe(false);
        expect(jumpReach(CHASE.SPEED * CHASE.BEAR.STUMBLE_KEEP)).toBeGreaterThan(D);
        expect(jumpReach(CHASE.SPEED)).toBeGreaterThan(D * 2);    // at full speed there is time to pick the moment
    });

    it('a stalactite starts shaking where it shows, and lands as a cat at full speed gets under it', () => {
        const S = CHASE.STALACTITE;
        const fallPx = V.CEILING_PX - S.LENGTH;                                          // its tip down to the floor
        const fall = fallTimeS(fallPx, S.FALL_GRAVITY, S.MAX_FALL_SPEED);
        expect(fallTimeS(10, 10, 100)).toBeCloseTo(Math.sqrt(2), 6);                   // never reaches the top speed
        expect(fallTimeS(1000, 100, 10)).toBeCloseTo(0.1 + (1000 - 0.5) / 10, 6);      // mostly at the top speed
        const trigger = stalactiteTrigger(CHASE.SPEED, S.SHAKE_MS, fall);
        expect(trigger).toBeLessThan(CHASE.SPEED * V.REACTION_S);                      // on screen when it starts
        // The scene's StalactiteLife, stepped at 60 Hz, lands within a frame or two of that.
        const life = new StalactiteLife(S, fallPx);
        life.update(0, true);
        let ms = 0;
        while (life.update(1000 / 60, false) !== 'shattered') ms += 1000 / 60;
        expect(Math.abs(ms - (S.SHAKE_MS + fall * 1000))).toBeLessThan(40);
        expect(under(cat(0, 900), 0, 900, S.SIZE)).toBe(true);
        expect(under(cat((S.SIZE + C.WIDTH) / 2 + 1, 900), 0, 900, S.SIZE)).toBe(false);
    });
});

describe('the look of the run (M13 step 5)', () => {
    const L = CHASE.LOOK;

    it('colours mix toward the moonlight; there is none until the last stretch, all of it at the end', () => {
        expect(mix(0x000000, 0xffffff, 0.5)).toBe(0x808080);
        expect(mix(0x102030, 0xb8c6ff, 0)).toBe(0x102030);
        expect(mix(0x102030, 0xb8c6ff, 1)).toBe(0xb8c6ff);
        expect(moonLight(0.5, L.MOON.FROM)).toBe(0);
        expect(moonLight(L.MOON.FROM, L.MOON.FROM)).toBe(0);
        expect(moonLight(1, L.MOON.FROM)).toBe(1);
        expect(moonLight((1 + L.MOON.FROM) / 2, L.MOON.FROM)).toBeCloseTo(0.5, 6);
    });

    it('crystals stand in about CRYSTAL_SHARE of the wall slots, each inside its slot, the same every run', () => {
        let filled = 0;
        for (let k = 0; k < 400; k++) for (const side of [-1, 1]) {
            const z = wallCrystal(k, side, L.CRYSTAL_EVERY, L.CRYSTAL_SHARE);
            expect(z).toBe(wallCrystal(k, side, L.CRYSTAL_EVERY, L.CRYSTAL_SHARE));
            if (z === null) continue;
            filled++;
            expect(z).toBeGreaterThanOrEqual(k * L.CRYSTAL_EVERY);
            expect(z).toBeLessThan((k + 1) * L.CRYSTAL_EVERY);
        }
        expect(filled / 800).toBeCloseTo(L.CRYSTAL_SHARE, 1);
        // The pool is big enough for every crystal the drawn stretch can hold.
        const stretch = V.DRAW_BEHIND + CHASE.SPEED * V.REACTION_S + V.STRIPE_PX;
        expect(L.CRYSTAL_POOL).toBeGreaterThanOrEqual(2 * Math.ceil(stretch / L.CRYSTAL_EVERY + 1));
    });
});

describe('feathers and the level (M13 step 11)', () => {
    const F = CHASE.FEATHER, C = CHASE.CAT;
    const cat = (x: number, z: number, height = 0): CatBox => ({ x, z, width: C.WIDTH, length: C.LENGTH, height });

    it('a feather on the floor is picked up running by; a high one only in a jump', () => {
        expect(featherReach(cat(0, 100), C.HEIGHT, 5, 105, F.FLOAT_PX, F)).toBe(true);
        expect(featherReach(cat(40, 100), C.HEIGHT, 5, 105, F.FLOAT_PX, F)).toBe(false);          // too far across
        expect(featherReach(cat(0, 100), C.HEIGHT, 0, 100, F.HIGH_PX, F)).toBe(false);            // over its head
        expect(F.HIGH_PX).toBeGreaterThanOrEqual(C.HEIGHT);
        const hop = new Hop(CHASE.HOP);
        hop.start();
        let reached = false;
        for (let i = 0; i < 60 && (hop.airborne || i === 0); i++) { hop.step(1 / 60); if (featherReach(cat(0, 100, hop.height), C.HEIGHT, 0, 100, F.HIGH_PX, F)) reached = true; }
        expect(reached).toBe(true);
        expect(F.HIGH_PX).toBeLessThan(CHASE.HOP.HEIGHT_PX + C.HEIGHT);
    });

    it('the level keeps everything inside the tunnel; what must be jumped is far enough apart to jump each', () => {
        const r = route as ChaseRoute, half = CHASE.WIDTH / 2;
        for (const t of r.things) {
            expect(t.z).toBeGreaterThan(0);
            expect(t.z).toBeLessThan(r.length - CHASE.FINALE.CHASM_PX * 4);         // the last stretch before the chasm is clear
            if ('x' in t) expect(Math.abs(t.x) + ('width' in t ? t.width / 2 : 0)).toBeLessThanOrEqual(half);
        }
        const across = r.things.filter(t => t.type === 'crack' || ((t.type === 'root' || t.type === 'pebbles') && t.width >= CHASE.WIDTH)).map(t => t.z).sort((a, b) => a - b);
        // In time (the run speeds up): a hop's air time and a little more, so the cat has landed before it must jump again
        // (the crack run and the root run, 2026-12-18, are ~0.6 s apart: that is the tightest).
        const H = CHASE.HOP, airS = H.TIME_TO_APEX * (1 + 1 / Math.sqrt(H.FALL_MULT));
        const time = (z: number) => travelS(0, z, CHASE.SPEED, r.descent!, CHASE.DESCENT);
        for (let i = 1; i < across.length; i++) expect(time(across[i]) - time(across[i - 1]), `at ${across[i]}`).toBeGreaterThanOrEqual(airS + 0.05);
    });
});
