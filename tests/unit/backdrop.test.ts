import { describe, expect, it } from 'vitest';
import { backdropAt } from '../../src/core/backdrop';

const SHOW = 8000, FADE = 1500;

describe('the title background', () => {
    it('starts on the first background, nothing fading', () => {
        expect(backdropAt(0, 4, SHOW, FADE)).toEqual({ current: 0, next: 1, t: 0 });
        expect(backdropAt(SHOW - FADE, 4, SHOW, FADE).t).toBe(0);
    });

    it('fades into the next one over the last part of each turn, eased', () => {
        const mid = backdropAt(SHOW - FADE / 2, 4, SHOW, FADE);
        expect(mid).toMatchObject({ current: 0, next: 1 });
        expect(mid.t).toBeCloseTo(0.5);
        expect(backdropAt(SHOW - FADE / 4, 4, SHOW, FADE).t).toBeLessThan(1);
        expect(backdropAt(SHOW - 1, 4, SHOW, FADE).t).toBeGreaterThan(0.99);
    });

    it('then shows the next one, and after the last comes the first again', () => {
        expect(backdropAt(SHOW, 4, SHOW, FADE)).toEqual({ current: 1, next: 2, t: 0 });
        expect(backdropAt(3 * SHOW + 100, 4, SHOW, FADE)).toMatchObject({ current: 3, next: 0 });
        expect(backdropAt(4 * SHOW + 100, 4, SHOW, FADE)).toMatchObject({ current: 0, next: 1 });
    });

    it('a single background never changes', () => {
        expect(backdropAt(123456, 1, SHOW, FADE)).toEqual({ current: 0, next: 0, t: 0 });
    });
});
