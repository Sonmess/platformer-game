import { describe, expect, it } from 'vitest';
import { ShoreVisit } from '../../src/core/shore';

const feel = { TRIGGER: 600, FAR: 80, NEAR: 6, SPEED: 40, ACT_MS: 1500, LEAVE_SPEED: 70 };

describe('an animal on the bank', () => {
    it('waits hidden until the boat is near, runs to the water, stays a while, and goes back', () => {
        const a = new ShoreVisit(2000, feel);
        expect(a.update(16, 1000)).toBeNull();
        expect(a.phase).toBe('hidden');
        expect(a.update(16, 1400)).toBe('coming');
        let t = 0;
        while (a.phase === 'coming' && t < 10000) { a.update(16, 1400); t += 16; }
        expect(t / 1000).toBeCloseTo((feel.FAR - feel.NEAR) / feel.SPEED, 0);
        expect(a.phase).toBe('acting');
        expect(a.offset).toBe(feel.NEAR);
        a.update(feel.ACT_MS / 2, 1500);
        expect(a.acted).toBeCloseTo(0.5, 1);
        a.update(feel.ACT_MS / 2, 1600);
        expect(a.phase).toBe('leaving');
        while (a.phase === 'leaving' && t < 20000) { a.update(16, 1700); t += 16; }
        expect(a.phase).toBe('gone');
        expect(a.offset).toBe(feel.FAR);
        expect(a.update(1000, 1800)).toBeNull();                    // once is enough
    });

    it('starts again when the boat comes back from behind it (after a crash)', () => {
        const a = new ShoreVisit(2000, feel);
        a.update(16, 1500);
        a.update(5000, 1500);
        expect(a.phase).not.toBe('hidden');
        a.update(16, 1000);
        expect(a.phase).toBe('hidden');
        expect(a.offset).toBe(feel.FAR);
    });
});

describe('a beaver on the bank', () => {
    it('leaves by jumping into the water instead of going back', () => {
        const a = new ShoreVisit(2000, { ...feel, LEAVE_TO: -20 });
        a.update(16, 1500);
        for (let t = 0; t < 10000 && a.phase !== 'gone'; t += 16) a.update(16, 1500);
        expect(a.phase).toBe('gone');
        expect(a.offset).toBe(-20);
    });
});
