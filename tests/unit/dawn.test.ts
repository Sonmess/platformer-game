import { describe, expect, it } from 'vitest';
import { lerpColor, levelProgress, smoothstep, sunY } from '../../src/core/dawn';

describe('the dawn', () => {
    it('measures how far through the level the camera is', () => {
        expect(levelProgress(0, 1000)).toBe(0);
        expect(levelProgress(500, 1000)).toBe(0.5);
        expect(levelProgress(1200, 1000)).toBe(1);
        expect(levelProgress(-10, 1000)).toBe(0);
        expect(levelProgress(100, 0)).toBe(0);
    });

    it('blends colours channel by channel', () => {
        expect(lerpColor(0x000000, 0xffffff, 0)).toBe(0x000000);
        expect(lerpColor(0x000000, 0xffffff, 1)).toBe(0xffffff);
        expect(lerpColor(0x204060, 0x406080, 0.5)).toBe(0x305070);
        expect(lerpColor(0x102030, 0x405060, 2)).toBe(0x405060);
    });

    it('raises the sun only after its start, smoothly up to the top', () => {
        expect(sunY(0, 200, 60, 0.3)).toBe(200);
        expect(sunY(0.3, 200, 60, 0.3)).toBe(200);
        expect(sunY(1, 200, 60, 0.3)).toBe(60);
        expect(sunY(0.65, 200, 60, 0.3)).toBeCloseTo(130, 6);
        expect(smoothstep(0.5)).toBe(0.5);
    });
});
