import { describe, expect, it } from 'vitest';
import { CHASE } from '../../src/config/constants';
import { BearChase, bearLoudness } from '../../src/core/bear';

const B = CHASE.BEAR, SPEED = CHASE.SPEED;
/** Runs `ms` in 10 ms steps; returns how many lunges began. */
const run = (bear: BearChase, ms: number) => {
    let lunges = 0;
    for (let t = 0; t < ms; t += 10) if (bear.update(10, SPEED).lunged) lunges++;
    return lunges;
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

    it('a stumble slows the cat for STUMBLE_MS and the bear comes close; then the cat draws away again', () => {
        const bear = new BearChase(B);
        bear.stumble();
        expect(bear.speedFactor).toBe(B.STUMBLE_KEEP);
        run(bear, B.STUMBLE_MS);
        expect(bear.stumbling).toBe(false);
        expect(bear.gap).toBeCloseTo(B.GAP_PX - SPEED * (1 - B.STUMBLE_KEEP) * B.STUMBLE_MS / 1000, 6);
        expect(bear.close).toBe(true);
        expect(bear.caught).toBe(false);                     // one stumble is only a scare
        run(bear, 1000);
        expect(bear.gap).toBeCloseTo(B.GAP_PX - 55 + B.RECOVER_PX_S, 6);
        run(bear, 5000);
        expect(bear.gap).toBe(B.GAP_PX);
    });

    it('a second stumble while the bear is still close is a catch; one after drawing away is not', () => {
        const quick = new BearChase(B);
        quick.stumble(); run(quick, B.STUMBLE_MS + 200);
        quick.stumble(); run(quick, B.STUMBLE_MS);
        expect(quick.caught).toBe(true);
        expect(quick.gap).toBe(B.CATCH_PX);                  // never past the catch

        const later = new BearChase(B);
        later.stumble(); run(later, B.STUMBLE_MS + 2000);
        later.stumble(); run(later, B.STUMBLE_MS);
        expect(later.caught).toBe(false);
        expect(later.close).toBe(true);
    });

    it('back at a checkpoint it starts farther back and closes in to GAP_PX', () => {
        const bear = new BearChase(B);
        bear.stumble(); run(bear, 300);
        bear.reset(B.RESPAWN_GAP_PX);
        expect(bear.stumbling).toBe(false);
        run(bear, 1000);
        expect(bear.gap).toBeCloseTo(B.RESPAWN_GAP_PX - B.RECOVER_PX_S, 6);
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
        for (let t = 0; t < 20_000; t += 10) { c.update(10, SPEED); peak = Math.max(peak, c.lungeOffset); }
        expect(peak).toBeGreaterThan(B.LUNGE.PX * 0.9);
        expect(peak).toBeLessThanOrEqual(B.LUNGE.PX);
        expect(c.gap).toBe(B.GAP_PX);                        // lunging moved nothing

        const near = new BearChase(B);
        while (!near.update(10, SPEED).lunged);              // a lunge has just begun …
        near.update(B.LUNGE.MS / 2, SPEED);                  // … and is at its reach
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
