import { describe, expect, it } from 'vitest';
import { CHASE } from '../../src/config/constants';
import { BearChase, bearLoudness, stumbleLoss } from '../../src/core/bear';

const B = CHASE.BEAR, N = B.STUMBLES_TO_CATCH.normal;
/** The ground one stumble costs on the normal difficulty, px. */
const LOSS = stumbleLoss(B, N);
/** Runs `ms` in 10 ms steps; returns how many lunges began. */
const run = (bear: BearChase, ms: number) => {
    let lunges = 0;
    for (let t = 0; t < ms; t += 10) if (bear.update(10).lunged) lunges++;
    return lunges;
};
/** Runs `ms` in 10 ms steps; whether the bear had the cat at any step (the scene ends the run there). */
const catches = (bear: BearChase, ms: number) => {
    let caught = false;
    for (let t = 0; t < ms; t += 10) { bear.update(10); caught ||= bear.caught; }
    return caught;
};

describe('the bear behind the cat (M13 step 3)', () => {
    it('runs GAP_PX behind while nothing goes wrong', () => {
        const bear = new BearChase(B);
        run(bear, 3000);
        expect(bear.gap).toBe(B.GAP_PX);
        expect(bear.close).toBe(false);
        expect(bear.caught).toBe(false);
        expect(bear.speedFactor).toBe(1);
    });

    it('a stumble slows the cat for STUMBLE_MS and the bear comes close; then the cat draws away again, slowly', () => {
        const bear = new BearChase(B);
        bear.stumble(N);
        expect(bear.speedFactor).toBe(B.STUMBLE_KEEP);
        run(bear, B.STUMBLE_MS);
        expect(bear.stumbling).toBe(false);
        expect(bear.gap).toBeCloseTo(B.GAP_PX - LOSS, 6);
        expect(bear.close).toBe(true);
        expect(bear.caught).toBe(false);                     // one stumble is only a scare
        run(bear, 1000);
        expect(bear.gap).toBeCloseTo(B.GAP_PX - LOSS + LOSS / B.FORGIVE_S, 6);
        run(bear, B.FORGIVE_S * 1000);
        expect(bear.gap).toBe(B.GAP_PX);
    });

    it('STUMBLES_TO_CATCH in a row are a catch, by the difficulty: easy 3, normal 2, hard 1 (2026-12-18)', () => {
        expect(B.STUMBLES_TO_CATCH).toEqual({ easy: 3, normal: 2, hard: 1 });
        for (const n of Object.values(B.STUMBLES_TO_CATCH)) {
            const bear = new BearChase(B);
            for (let i = 1; i <= n; i++) {
                bear.stumble(n);
                expect(catches(bear, B.STUMBLE_MS + 100), `${i} of ${n}`).toBe(i === n);
            }
            expect(bear.gap).toBeGreaterThanOrEqual(B.CATCH_PX);   // never past the catch
        }
    });

    it('"in a row": under FORGIVE_S / 2 of clean running between them all is a catch, more is not, on every difficulty', () => {
        for (const n of [B.STUMBLES_TO_CATCH.easy, B.STUMBLES_TO_CATCH.normal]) {
            const spread = (cleanMs: number) => {
                const bear = new BearChase(B);
                let caught = false;
                for (let i = 0; i < n; i++) {
                    bear.stumble(n); caught ||= catches(bear, B.STUMBLE_MS);
                    if (i < n - 1) run(bear, cleanMs / (n - 1));
                }
                return { caught, gap: bear.gap };
            };
            expect(spread(B.FORGIVE_S * 500 - 500).caught, `${n} quick`).toBe(true);
            const later = spread(B.FORGIVE_S * 500 + 500);
            expect(later.caught, `${n} spread`).toBe(false);
            expect(later.gap).toBeLessThan(B.CATCH_PX + 10);   // only just
        }
        expect(B.FORGIVE_S / 2).toBeGreaterThanOrEqual(8);   // about 10 s
    });

    it('back at a checkpoint it starts farther back and closes in to GAP_PX', () => {
        const bear = new BearChase(B);
        bear.stumble(N); run(bear, 300);
        bear.reset(B.RESPAWN_GAP_PX);
        expect(bear.stumbling).toBe(false);
        run(bear, 1000);
        expect(bear.gap).toBeCloseTo(B.RESPAWN_GAP_PX - B.CLOSE_IN_PX_S, 6);
        run(bear, 10_000);
        expect(bear.gap).toBe(B.GAP_PX);
    });

    it('lunges now and then on a fixed rhythm; a lunge only looks closer and never reaches past the catch', () => {
        const a = new BearChase(B), b = new BearChase(B);
        const n = run(a, 30_000);
        expect(n).toBeGreaterThanOrEqual(Math.floor(30_000 / (B.LUNGE.EVERY_MS * (1 + B.LUNGE.JITTER) + B.LUNGE.MS)));
        expect(run(b, 30_000)).toBe(n);                      // the same every run
        const c = new BearChase(B);
        let peak = 0;
        for (let t = 0; t < 20_000; t += 10) { c.update(10); peak = Math.max(peak, c.lungeOffset); }
        expect(peak).toBeGreaterThan(B.LUNGE.PX * 0.9);
        expect(peak).toBeLessThanOrEqual(B.LUNGE.PX);
        expect(c.gap).toBe(B.GAP_PX);                        // lunging moved nothing

        const near = new BearChase(B);
        while (!near.update(10).lunged);              // a lunge has just begun …
        near.update(B.LUNGE.MS / 2);                  // … and is at its reach
        near.gap = B.CATCH_PX + 5;                           // with the bear almost on the cat
        expect(near.lunging).toBe(true);
        expect(near.lungeOffset).toBe(5);
        expect(near.gap - near.lungeOffset).toBe(B.CATCH_PX);
    });
});

describe('how loud the bear is (M13 step 6)', () => {
    const loud = (gap: number) => bearLoudness(gap, B.CATCH_PX, B.RESPAWN_GAP_PX, CHASE.SOUND.MIN_VOLUME);

    it('quiet far back, full on the cat, louder the closer it comes', () => {
        expect(loud(B.RESPAWN_GAP_PX)).toBe(CHASE.SOUND.MIN_VOLUME);
        expect(loud(B.RESPAWN_GAP_PX * 2)).toBe(CHASE.SOUND.MIN_VOLUME);
        expect(loud(B.CATCH_PX)).toBe(1);
        expect(loud(B.CLOSE_PX)).toBeGreaterThan(loud(B.GAP_PX));
        expect(loud(B.GAP_PX)).toBeGreaterThan(CHASE.SOUND.MIN_VOLUME);
    });
});
