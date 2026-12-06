import { describe, expect, it } from 'vitest';
import { CHASE } from '../../src/config/constants';
import { BatFlock, CaveBat, batRoost, caveDecor, crystalLook, crystalShare, drop, flockAt, puddle, wallAt, wallBulge, type DecorKind } from '../../src/core/cave';

// The living cave of the bear's run (M13 step 9): decoration, water and bats, all deterministic and out of the cat's way.

const K = CHASE.CAVE, half = CHASE.WIDTH / 2, top = CHASE.VIEW.CEILING_PX;
const slots = (n: number) => Array.from({ length: n }, (_, k) => k);

describe('walls', () => {
    it('lean in by up to BULGE_PX, smoothly along the tunnel (bands always meet), the same every run', () => {
        const W = K.WALL;
        let last = wallBulge(0, -1, W.STEP_PX, W.BULGE_PX);
        const seen = new Set<number>();
        for (let z = 1; z < 3000; z++) {
            const b = wallBulge(z, -1, W.STEP_PX, W.BULGE_PX);
            expect(b).toBeGreaterThanOrEqual(0);
            expect(b).toBeLessThanOrEqual(W.BULGE_PX);
            expect(Math.abs(b - last)).toBeLessThan(W.BULGE_PX * 2 / W.STEP_PX);       // no step between neighbours
            seen.add(Math.round(b));
            last = b;
        }
        expect(seen.size).toBeGreaterThan(8);                                             // and it does vary
        expect(wallBulge(777, 1, W.STEP_PX, W.BULGE_PX)).toBe(wallBulge(777, 1, W.STEP_PX, W.BULGE_PX));
        expect(wallBulge(777, 1, W.STEP_PX, W.BULGE_PX)).not.toBe(wallBulge(777, -1, W.STEP_PX, W.BULGE_PX));
    });

    it('stand straight up through the cat\'s room and lean only above it', () => {
        const W = K.WALL;
        expect(W.FROM * top).toBeGreaterThan(CHASE.CAT.HEIGHT * 3);
        expect(wallAt(half, 20, 0, top, W.FROM)).toBe(half);
        expect(wallAt(half, 20, W.FROM * top, top, W.FROM)).toBe(half);
        expect(wallAt(half, 20, top, top, W.FROM)).toBeCloseTo(half - 20);
    });
});

describe('decoration', () => {
    it('fills about SHARE of the slots with every kind, each inside its slot', () => {
        const D = K.DECOR;
        const filled = slots(2000).flatMap(k => [-1, 1].map(side => ({ k, d: caveDecor(k, side, D.EVERY, D.SHARE, D.KINDS) })));
        const got = filled.filter(f => f.d);
        expect(got.length / filled.length).toBeGreaterThan(D.SHARE - 0.05);
        expect(got.length / filled.length).toBeLessThan(D.SHARE + 0.05);
        const kinds = new Set(got.map(f => f.d!.kind));
        expect([...kinds].sort()).toEqual((['column', 'drips', 'rubble', 'stalagmite'] as DecorKind[]));
        for (const { k, d } of got) {
            expect(d!.z).toBeGreaterThanOrEqual(k * D.EVERY);
            expect(d!.z).toBeLessThan((k + 1) * D.EVERY);
        }
        expect(caveDecor(5, 1, D.EVERY, 0, D.KINDS)).toBeNull();
    });

    it('stands by the walls, out of the cat\'s way (it can never pass for an obstacle)', () => {
        // Each stands closer to the wall than the cat's middle can ever come (keepOnRiver: half a cat from the wall).
        for (const inset of Object.values(K.DECOR.INSET)) expect(inset).toBeLessThan(CHASE.CAT.WIDTH / 2);
    });
});

describe('crystals', () => {
    it('come in dark and bright stretches: one share for a whole stretch, every share somewhere', () => {
        const C = K.CRYSTAL;
        expect(crystalShare(10, C.STRETCH_PX, C.SHARES)).toBe(crystalShare(C.STRETCH_PX - 1, C.STRETCH_PX, C.SHARES));
        const shares = new Set(slots(60).map(i => crystalShare(i * C.STRETCH_PX, C.STRETCH_PX, C.SHARES)));
        expect([...shares].sort()).toEqual([...C.SHARES].sort());
    });

    it('glow in every colour, MIN..MAX big; a colour has its frame and its light', () => {
        const C = K.CRYSTAL, hues = CHASE.ART.CRYSTAL.frames.hues;
        expect(C.GLOWS.length).toBe(hues.length);
        const looks = slots(300).map(k => crystalLook(k, 1, hues.length, C.MIN, C.MAX));
        expect(new Set(looks.map(l => l.hue)).size).toBe(hues.length);
        for (const l of looks) {
            expect(l.scale).toBeGreaterThanOrEqual(C.MIN);
            expect(l.scale).toBeLessThanOrEqual(C.MAX);
        }
    });
});

describe('water', () => {
    it('puddles lie against a wall, never across the middle of the floor', () => {
        const P = K.PUDDLE;
        const all = slots(500).map(k => puddle(k, P.EVERY, P.SHARE, half, P.INSET, P.WIDTH)).filter(p => p !== null);
        expect(all.length).toBeGreaterThan(100);
        for (const p of all) {
            expect(Math.abs(p.x) + p.w / 2).toBeCloseTo(half - P.INSET);
            expect(Math.abs(p.x) - p.w / 2).toBeGreaterThan(0);
        }
        expect(new Set(all.map(p => Math.sign(p.x))).size).toBe(2);
    });

    it('a drop falls (faster and faster), rings on the floor, then waits for the next', () => {
        const D = K.DROP;
        const k = slots(50).find(n => drop(n, D.EVERY, D.SHARE, half, 0, D.PERIOD_MS, D.FALL_MS, D.RIPPLE_MS) !== null
            || drop(n, D.EVERY, D.SHARE, half, D.PERIOD_MS / 2, D.PERIOD_MS, D.FALL_MS, D.RIPPLE_MS) !== null)!;
        const phases: string[] = [];
        let lastFall = -1;
        for (let t = 0; t < D.PERIOD_MS * 2; t += 10) {
            const d = drop(k, D.EVERY, D.SHARE, half, t, D.PERIOD_MS, D.FALL_MS, D.RIPPLE_MS);
            const phase = !d ? 'none' : d.fall !== null ? 'fall' : 'ripple';
            if (phases.at(-1) !== phase) { phases.push(phase); lastFall = -1; }
            if (d?.fall != null) {
                expect(d.fall).toBeGreaterThan(lastFall);
                lastFall = d.fall;
                expect(Math.abs(d.x)).toBeLessThan(half);
            }
        }
        const cycle = phases.join(' ');
        expect(cycle).toContain('fall ripple none');
    });
});

describe('bats', () => {
    const F = K.BATS.FLIGHT;

    it('roost under the ceiling, never right at a wall', () => {
        const roosts = slots(400).map(k => batRoost(k, K.BATS.EVERY, K.BATS.SHARE, half)).filter(r => r !== null);
        expect(roosts.length).toBeGreaterThan(150);
        for (const r of roosts) expect(Math.abs(r.x)).toBeLessThan(half * 0.75);
    });

    it('a hanging bat takes off as the cat runs under it, overtakes it toward the eye, dropping, and is gone', () => {
        const bat = new CaveBat({ x: 10, z: 500 }, F, top, 1);
        expect(bat.update(0.016, 300)).toBe(false);
        expect(bat.phase).toBe('hanging');
        expect(bat.h).toBe(top);
        expect(bat.update(0.016, 500 - F.TRIGGER_PX)).toBe(true);       // the cat is under it
        expect(bat.phase).toBe('flying');
        let catZ = 500;
        for (let i = 0; i < 20; i++) { catZ += CHASE.SPEED * 0.05; bat.update(0.05, catZ); }
        expect(bat.z).toBeGreaterThan(catZ);                             // faster than the cat
        expect(bat.h).toBeLessThan(top - F.DROP_PX / 2);
        expect(bat.x).toBeGreaterThan(10);                               // swerving its way
        for (let i = 0; i < 100 && bat.phase !== 'gone'; i++) { catZ += CHASE.SPEED * 0.05; bat.update(0.05, catZ); }
        expect(bat.phase).toBe('gone');
        expect(bat.startle()).toBe(false);
    });

    it('the roar startles the den\'s bats (they never notice the cat creeping by)', () => {
        const bat = new CaveBat({ x: 0, z: -100 }, F, top, -1);
        expect(bat.startle()).toBe(true);
        expect(bat.startle()).toBe(false);
        bat.update(0.1, -50);
        expect(bat.z).toBeGreaterThan(-100);
        expect(bat.x).toBeLessThan(0);
    });

    it('a flock flies up the tunnel away from the eye, its bats spread out, and goes into the dark', () => {
        const L = K.FLOCK;
        const flock = new BatFlock(400, 0, L, 3);
        expect(flock.bats).toHaveLength(L.SIZE);
        const z0 = flock.at(0).z;
        flock.update(0.5);
        expect(flock.at(0).z).toBeCloseTo(z0 - L.SPEED * 0.5);
        for (let i = 0; i < L.SIZE; i++) {
            const b = flock.at(i);
            expect(Math.abs(b.x)).toBeLessThanOrEqual(L.SPREAD_X);
            expect(Math.abs(b.h - L.HEIGHT)).toBeLessThanOrEqual(L.SPREAD_H);
        }
        expect(new Set(slots(L.SIZE).map(i => flock.at(i).wings)).size).toBeGreaterThan(0);
        let catZ = 200;
        expect(flock.goneBehind(catZ)).toBe(false);
        for (let i = 0; i < 100 && !flock.goneBehind(catZ); i++) { flock.update(0.1); catZ += CHASE.SPEED * 0.1; }
        expect(flock.goneBehind(catZ)).toBe(true);
    });

    it('flocks come now and then (about SHARE of the slots)', () => {
        const n = slots(1000).filter(k => flockAt(k, K.FLOCK.SHARE)).length;
        expect(n / 1000).toBeGreaterThan(K.FLOCK.SHARE - 0.06);
        expect(n / 1000).toBeLessThan(K.FLOCK.SHARE + 0.06);
    });
});
