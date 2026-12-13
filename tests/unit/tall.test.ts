import { describe, expect, it } from 'vitest';
import { layerOffsetY, verticalLead } from '../../src/core/tall';
import { heightProgress } from '../../src/core/dawn';
import { CAMERA, HILL_PARALLAX, LEVELS, levelDef, levelOf } from '../../src/config/constants';

const T = CAMERA.TALL;

describe('a tall level\'s camera lead (M15)', () => {
    it('a little up on the ground, more up while climbing or rising, down while falling fast', () => {
        expect(verticalLead({ climbing: false, onGround: true, vy: 0 }, T)).toBe(T.REST_UP_PX);
        expect(verticalLead({ climbing: true, onGround: false, vy: 0 }, T)).toBe(T.CLIMB_UP_PX);
        expect(verticalLead({ climbing: true, onGround: false, vy: 400 }, T)).toBe(T.CLIMB_UP_PX);    // sliding down a vine still looks up
        expect(verticalLead({ climbing: false, onGround: false, vy: -T.RISE_SPEED }, T)).toBe(T.CLIMB_UP_PX);
        expect(verticalLead({ climbing: false, onGround: false, vy: T.FALL_SPEED }, T)).toBe(-T.FALL_DOWN_PX);
        expect(verticalLead({ climbing: false, onGround: false, vy: T.FALL_SPEED - 1 }, T)).toBe(T.REST_UP_PX);   // the top of a hop
        expect(verticalLead({ climbing: false, onGround: true, vy: 500 }, T)).toBe(T.REST_UP_PX);
        expect(T.CLIMB_UP_PX).toBeGreaterThan(T.REST_UP_PX);
    });
});

describe('the layers sink as the camera climbs (M15)', () => {
    it('sit as drawn at the bottom, sink by their factor of the climb, in whole px, never past the ends', () => {
        expect(layerOffsetY(800, 800, 0.25)).toBe(0);
        expect(layerOffsetY(0, 800, 0.25)).toBe(200);
        expect(layerOffsetY(400, 800, 0.1)).toBe(40);
        expect(layerOffsetY(799, 800, 0.3)).toBe(0);               // 0.3 px → 0
        expect(layerOffsetY(-50, 800, 0.25)).toBe(200);            // above the top (a shake): no further
        expect(layerOffsetY(900, 800, 0.25)).toBe(0);
        expect(layerOffsetY(0, 800, 0)).toBe(0);                   // no factorY: it stays
        expect(layerOffsetY(0, 0, 0.5)).toBe(0);                   // a level as tall as the screen
    });

    it('the hill\'s near layers sink more than the far ones, and the sky barely', () => {
        const f = HILL_PARALLAX.LAYERS.map(l => l.factorY ?? 0);
        for (let i = 1; i < f.length; i++) expect(f[i]).toBeGreaterThanOrEqual(f[i - 1]);
        expect(f[0]).toBeLessThan(0.05);
    });
});

describe('the first light follows the height (M15)', () => {
    it('0 at the bottom, 1 at the top, clamped', () => {
        expect(heightProgress(800, 800)).toBe(0);
        expect(heightProgress(0, 800)).toBe(1);
        expect(heightProgress(200, 800)).toBe(0.75);
        expect(heightProgress(-10, 800)).toBe(1);
        expect(heightProgress(900, 800)).toBe(0);
        expect(heightProgress(100, 0)).toBe(0);
    });

    it('only the hill and the sled ride (M16, going down) are tall; the hill\'s top sky is the dawn\'s, its layers lit at the top and dark at the foot', () => {
        expect(LEVELS.filter(l => l.kind === 'platform' && l.tall).map(l => l.id)).toEqual(['hill', 'sled']);
        const hill = levelDef(levelOf('hill')), dawn = levelDef(levelOf('dawn'));
        if (hill.kind !== 'platform' || dawn.kind !== 'platform') throw new Error('platform levels');
        expect(hill.skyColorTo).toBe(dawn.skyColor);
        expect(hill.skyColor).toBe(HILL_PARALLAX.SKY_COLOR);
        expect(hill.parallax.map(l => l.key)).toEqual(['hill-sky', 'hill-sky-dawn', 'hill-far', 'hill-mid', 'hill-near']);
        expect(hill.parallax.some(l => l.key === 'hill-sky-dawn' && l.fadeIn)).toBe(true);
        // Darker at the foot (the night), lit at the top (the first light).
        const channels = (c: number) => [(c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff];
        for (const l of hill.parallax.filter(l => l.tint !== undefined)) {
            const to = channels(l.tintTo!);
            channels(l.tint!).forEach((v, i) => expect(v).toBeLessThan(to[i]));
        }
    });
});
