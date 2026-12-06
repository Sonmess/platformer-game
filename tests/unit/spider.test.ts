import { describe, expect, it } from 'vitest';
import { PLAYER, PLAYER_FEEL, SPIDER } from '../../src/config/constants';
import { SpiderDrop } from '../../src/core/spider';

// The spider of the deep woods (M14 step 7): hangs, twitches when the cat comes under it, drops, waits, climbs back.

const step = 1000 / 60;
const below = { x: 0, y: 100 };
const run = (s: SpiderDrop, ms: number, cat: { x: number; y: number } | null) => {
    const out: string[] = [];
    for (let t = 0; t < ms; t += step) { const e = s.update(step, cat); if (e) out.push(e); }
    return out;
};

describe('the spider on its thread', () => {
    it('hangs until the cat is under it, then twitches, drops to its bottom, holds, climbs back and rests', () => {
        const s = new SpiderDrop(SPIDER, 120);
        expect(s.offset).toBe(SPIDER.HANG_PX);
        expect(run(s, 500, { x: SPIDER.TRIGGER_X + 5, y: 100 })).toEqual([]);       // beside it
        expect(run(s, 500, { x: 0, y: -20 })).toEqual([]);                         // above it
        expect(run(s, 500, { x: 0, y: SPIDER.TRIGGER_BELOW + 10 })).toEqual([]);    // far below
        expect(run(s, step, below)).toEqual(['twitching']);
        expect(s.offset).toBe(SPIDER.HANG_PX);
        const drop = run(s, SPIDER.WARN_MS + (120 - SPIDER.HANG_PX) / SPIDER.DROP_PX_S * 1000 + 3 * step, below);
        expect(drop).toEqual(['dropping', 'holding']);
        expect(s.offset).toBe(120);
        expect(run(s, SPIDER.HOLD_MS + step, null)).toEqual(['climbing']);
        while (s.phase === 'climbing') s.update(step, null);
        expect(s.phase).toBe('resting');
        expect(s.offset).toBe(SPIDER.HANG_PX);
        expect(run(s, SPIDER.REST_MS - 2 * step, below)).toEqual([]);              // not again at once
        expect(run(s, 4 * step, below)).toEqual(['hanging', 'twitching']);
    });

    it('is fair: a cat running under it at full speed is past before it lands; one standing under it is caught', () => {
        const bottom = 120, catHalf = PLAYER.WIDTH / 2, spiderHalf = SPIDER.WIDTH / 2;
        const s = new SpiderDrop(SPIDER, bottom);
        // The cat runs in from the left at runSpeed; where is it when the spider reaches its height?
        let x = -SPIDER.TRIGGER_X - 30;
        let hitAt: number | null = null;
        for (let t = 0; t < 3000 && hitAt === null; t += step) {
            x += PLAYER_FEEL.runSpeed * step / 1000;
            s.update(step, { x, y: bottom - SPIDER.HEIGHT });
            if (s.offset >= bottom - SPIDER.HEIGHT) hitAt = x;
        }
        expect(hitAt).not.toBeNull();
        expect(hitAt!).toBeGreaterThan(spiderHalf + catHalf);                        // clear of it
        const still = new SpiderDrop(SPIDER, bottom);
        run(still, SPIDER.WARN_MS + (bottom - SPIDER.HANG_PX) / SPIDER.DROP_PX_S * 1000 + 100, { x: 0, y: bottom - SPIDER.HEIGHT });
        expect(still.phase).toBe('holding');
        expect(still.offset).toBe(bottom);
    });

    it('a meow sends it back up: twitching = no drop, dropping or holding = climbs; reset() hangs it again', () => {
        const s = new SpiderDrop(SPIDER, 120);
        run(s, step, below);
        s.climbBack();
        expect(s.phase).toBe('hanging');
        run(s, SPIDER.WARN_MS + 200, below);
        expect(s.phase).toBe('dropping');
        s.climbBack();
        expect(s.phase).toBe('climbing');
        const at = s.offset;
        run(s, 100, below);
        expect(s.offset).toBeLessThan(at);
        s.reset();
        expect(s.phase).toBe('hanging');
        expect(s.offset).toBe(SPIDER.HANG_PX);
        expect(s.dropPx).toBe(120 - SPIDER.HANG_PX);
    });
});
