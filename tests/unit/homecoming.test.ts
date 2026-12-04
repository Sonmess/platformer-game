import { describe, expect, it } from 'vitest';
import { Homecoming } from '../../src/core/homecoming';

const T = { ARRIVE_PX: 3, MAX_WALK_MS: 4000, OPEN_MS: 500, ENTER_MS: 700, CLOSE_MS: 600 };

describe('the way home', () => {
    it('walks the cat to the door, then opens, enters, closes and is home, each phase entered once', () => {
        const h = new Homecoming(100, T);
        expect(h.update(16, 40)).toEqual({ walk: 1, entered: null });
        expect(h.update(16, 160).walk).toBe(-1);                       // past the door: back to it
        expect(h.update(16, 98)).toEqual({ walk: 0, entered: 'opening' });
        expect(h.update(16, 40)).toEqual({ walk: 0, entered: null });    // arrived: never walks again
        const entered: (string | null)[] = [];
        for (let ms = 0; ms < 2000; ms += 16) entered.push(h.update(16, 98).entered);
        expect(entered.filter(e => e)).toEqual(['entering', 'closing', 'home']);
        expect(h.phase).toBe('home');
    });

    it('opens the door anyway when the cat cannot get there', () => {
        const h = new Homecoming(100, T);
        let entered = null;
        for (let ms = 0; ms <= T.MAX_WALK_MS && !entered; ms += 100) entered = h.update(100, 0).entered;
        expect(entered).toBe('opening');
    });
});
