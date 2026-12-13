import { describe, expect, it } from 'vitest';
import { Crosser } from '../../src/core/crosser';
import { CROSSER } from '../../src/config/constants';

// An animal crossing the sled track (M16 step 7).
const hare = () => new Crosser(CROSSER, 'hare', CROSSER.SIZE.hare, 500, 300);
const HALF = CROSSER.SIZE.hare.WIDTH / 2;
/** A sitting cat's sled box with its front at `front`. */
const sledBox = (front: number) => ({ left: front - 18, right: front, top: 300 - 14, bottom: 300 });

describe('an animal crossing the track', () => {
    it('runs out when a sled would get to it in TRIGGER_S (a slow one reckoned at MIN_SPEED), not once the sled is past', () => {
        const c = hare();
        const reach = (v: number) => 500 - HALF - Math.max(v, CROSSER.MIN_SPEED) * CROSSER.TRIGGER_S;
        expect(c.triggers(reach(300) - 2, 300)).toBe(false);
        expect(c.triggers(reach(300) + 2, 300)).toBe(true);
        expect(c.triggers(reach(20) + 2, 20)).toBe(true);
        expect(c.triggers(reach(20) - 2, 20)).toBe(false);
        expect(c.triggers(500, 300)).toBe(false);
    });

    it('out onto the track (in the way from halfway), then it stands until something sends it off', () => {
        const c = hare();
        c.start();
        expect(c.phase).toBe('entering');
        c.update(CROSSER.ENTER_MS * 0.4 / 1000);
        expect(c.inTheWay).toBe(false);
        expect(c.hits(sledBox(500), 2)).toBe(false);
        c.update(CROSSER.ENTER_MS * 0.2 / 1000);
        expect(c.inTheWay).toBe(true);
        expect(c.update(CROSSER.ENTER_MS / 1000)).toEqual(['standing']);
        c.update(60);
        expect(c.phase).toBe('standing');
        expect(c.hits(sledBox(500), 2)).toBe(true);
        expect(c.hits(sledBox(500 - HALF + 1), 2)).toBe(false);                 // grazing it is fine
        expect(c.hits({ ...sledBox(500), top: 250, bottom: 300 - 11 }, 2)).toBe(false);          // jumped over it
    });

    it('hears a meow ahead of the cat within HEAR_PX (not behind it, not far above); leaves and is gone after FLEE_MS', () => {
        const c = hare();
        expect(c.hears({ x: 400, y: 295 }, 1)).toBe(false);                     // still waiting off the track
        c.start();
        c.update(1);
        expect(c.hears({ x: 500 - CROSSER.HEAR_PX - 2, y: 295 }, 1)).toBe(false);
        expect(c.hears({ x: 500 - CROSSER.HEAR_PX + 2, y: 295 }, 1)).toBe(true);
        expect(c.hears({ x: 520, y: 295 }, 1)).toBe(false);                     // behind the cat
        expect(c.hears({ x: 520, y: 295 }, -1)).toBe(true);
        expect(c.hears({ x: 450, y: 295 - CROSSER.HEAR_HALF_HEIGHT_PX - 10 }, 1)).toBe(false);
        expect(c.leave(true)).toBe(true);
        expect(c.scared).toBe(true);
        expect(c.box()).toBeNull();
        expect(c.leave(true)).toBe(false);
        expect(c.update(CROSSER.FLEE_MS / 1000 + 0.01)).toEqual(['gone']);
    });

    it('bumped, it leaps off too; after a reset it waits again', () => {
        const c = hare();
        c.start();
        c.update(1);
        c.leave(false);
        expect(c.scared).toBe(false);
        c.reset();
        expect(c.phase).toBe('waiting');
        expect(c.scared).toBeNull();
        expect(c.triggers(400, 300)).toBe(true);
    });

    it('stands at the same moment at 30 / 60 / 144 FPS', () => {
        for (const fps of [30, 60, 144]) {
            const c = hare();
            c.start();
            let at = -1;
            for (let i = 1; i <= fps && at < 0; i++) if (c.update(1 / fps).includes('standing')) at = i / fps;
            expect(at).toBeGreaterThanOrEqual(CROSSER.ENTER_MS / 1000 - 1e-9);
            expect(at).toBeLessThan(CROSSER.ENTER_MS / 1000 + 1 / fps + 1e-9);
        }
    });
});
