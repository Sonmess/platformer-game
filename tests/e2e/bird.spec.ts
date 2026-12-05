import { test, expect } from '@playwright/test';
import { ASSETS, AUDIO, BIRD_ANIMS } from '../../src/config/constants';

// The story's blue bird (M12 step 2): one 16×12 sheet of poses (tools/sprites.mjs), its animations made in Preload,
// and its chirp (tools/sfx.mjs) loaded with the other sounds.

test('the bird\'s sheet, animations and chirp are loaded', async ({ page }) => {
    await page.goto('/?play');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Game');

    const sheet = await page.evaluate(key => {
        const t = window.__game!.game.textures.get(key);
        const f = t.get(0);
        return { frames: t.frameTotal - 1, w: f.width, h: f.height };     // frameTotal counts __BASE too
    }, ASSETS.BIRD.key);
    expect(sheet).toEqual({ frames: Object.keys(ASSETS.BIRD.FRAME).length, w: ASSETS.BIRD.frameWidth, h: ASSETS.BIRD.frameHeight });

    for (const a of BIRD_ANIMS) {
        const anim = await page.evaluate(key => {
            const an = window.__game!.game.anims.get(key);
            return an ? { frames: an.frames.map(f => Number(f.frame.name)), repeat: an.repeat } : null;
        }, a.key);
        expect(anim, a.key).toEqual({ frames: a.frames.map(p => ASSETS.BIRD.FRAME[p]), repeat: a.repeat });
    }

    const audio = await page.evaluate(() => window.__game!.audio());
    expect(audio.lengths[AUDIO.SFX.CHIRP.key]).toBeGreaterThan(0);
});
