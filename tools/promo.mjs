// Promo images (M9; the logo since 2026-12-18), drawn by the game itself: the start of the dusk forest (the cave mouth,
// the moon, a bat under a ledge, feathers, the cat), and over it the English logo (tools/logo.mjs: the letters, the logo cat and the blue
// bird, as on the title screen), a tagline and, on the link card, a call to action. Run with the dev server up
// (`npm run dev`, it needs the test API; another port: `PORT=8081 node tools/promo.mjs`):
//   node tools/promo.mjs
// → public/og-image.png (the card shown when a link is shared; deployed with the game, index.html points at it) and
//   promo/ (not deployed: the itch.io cover, a square logo, a wide banner).
// Each image is a window of the 480×270 game screen scaled up by a whole number, so pixels stay square and sharp; the
// logo is drawn at whole game pixels too.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const DEV = `http://localhost:${process.env.PORT ?? 8080}`;
const GAME = { WIDTH: 480, HEIGHT: 270 };
const SCENE = { url: '/?play=dusk', settleMs: 2500 };          // the dusk forest as it starts, at the cave mouth
const LANGUAGE = 'en';                                          // the logo's language (link cards and itch.io are English)
const POSE = { cat: 'sit', bird: 'chirp' };                     // the logo cat's and the bird's frames, by name
const TAGLINE = 'help her find a way home';
const CTA = { text: 'play free in your browser', color: '#ffe27a', panel: 0x000000, panelAlpha: 0.6, padX: 8, padY: 3, radius: 4 };   // the link card's call to action
const FONT = 'LostCatDigits, PixelifySans';
const TEXT_DEPTH = 1e6;                                         // over everything
const SHADE = { color: 0x000000, alpha: 0.35, pad: 6, radius: 6 };   // a soft panel behind the tagline, for the bright forest

// The logo's sizes and the cat's / bird's spots (written by tools/logo.mjs as a TS module; read here as data).
const ART = JSON.parse(readFileSync('src/config/logoArt.ts', 'utf8').replace(/^[\s\S]*?= /, '').replace(/ as const;\s*$/, ''));
const BIRD = { key: 'bird', frameHeight: 16, FRAME: { sit: 0, blink: 1, chirp: 2 } };   // ASSETS.BIRD

/** file, scale, `catX` = where the cat stands (world px; it moves the camera, the cave mouth is at 0–70; none = the
 *  spawn), the window kept (game px; keep the moon, x ≈ 140–162 and y ≈ 98–120 on screen, clear of the words), the
 *  logo's top centre (game px), the tagline's centre below it (`gap` from
 *  the logo's bottom) and its size; `cta` = the call to action on a panel (only on the link card, where a click opens
 *  the game). */
const IMAGES = [
    { file: 'public/og-image.png', scale: 3, crop: { x: 0, y: 60, w: 400, h: 210 }, logo: { x: 290, y: 62 }, tag: { gap: 10, size: 16 }, cta: { gap: 36, size: 16 } },
    { file: 'promo/itch-cover.png', scale: 2, crop: { x: 0, y: 20, w: 315, h: 250 }, logo: { x: 226, y: 30 }, tag: { gap: 14, size: 14 } },
    { file: 'promo/logo-square.png', scale: 2, catX: 200, crop: { x: 100, y: 14, w: 256, h: 256 }, logo: { x: 260, y: 30 }, tag: { gap: 14, size: 13 } },
    { file: 'promo/banner.png', scale: 3, crop: { x: 0, y: 88, w: 480, h: 160 }, logo: { x: 368, y: 94 }, tag: { gap: 10, size: 16 } }
];

mkdirSync('promo', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const img of IMAGES) {
    const page = await browser.newPage({ viewport: { width: GAME.WIDTH * img.scale, height: GAME.HEIGHT * img.scale } });
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text()); });
    await page.goto(DEV + SCENE.url);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    if (img.catX !== undefined) await page.evaluate(x => window.__game.teleport(x, 150), img.catX);
    await page.evaluate(ms => window.__game.wait(ms), SCENE.settleMs);
    await page.evaluate(({ img, art, CTA, TAGLINE, FONT, TEXT_DEPTH, SHADE, LANGUAGE, POSE, BIRD }) => {
        const g = window.__game.game;
        g.scene.getScene('Hud').sys.setVisible(false);
        const scene = g.scene.getScene('Game');
        const fixed = o => o.setDepth(TEXT_DEPTH).setScrollFactor(0);
        const colorOf = hex => parseInt(hex.slice(1), 16);
        const style = (size, stroke) => ({ fontFamily: FONT, fontSize: `${size}px`, color: '#ffffff', align: 'center', stroke: '#000000', strokeThickness: stroke });
        // The logo as the title draws it: the letters, the bird on the first letter, the cat on the last.
        const L = art[LANGUAGE], C = art.cat;
        const x = Math.round(img.logo.x - L.width / 2), y = Math.round(img.logo.y - (L.bird.y - (BIRD.frameHeight - 1)));
        const logo = [
            scene.add.image(x, y, `logo-${LANGUAGE}`).setOrigin(0, 0),
            scene.add.sprite(x + L.bird.x, y + L.bird.y - (BIRD.frameHeight - 1), BIRD.key, BIRD.FRAME[POSE.bird]).setOrigin(0, 0),
            scene.add.sprite(x + L.cat.x - Math.floor(C.frameWidth / 2), y + L.cat.y - C.feetY, 'logo-cat', C.frames[POSE.cat]).setOrigin(0, 0)
        ].map(fixed);
        const tagY = y + L.height + img.tag.gap;
        const tag = fixed(scene.add.text(img.logo.x, tagY, TAGLINE, style(img.tag.size, img.tag.size / 4)).setOrigin(0.5));
        const shade = fixed(scene.add.graphics()).setDepth(TEXT_DEPTH - 1);
        const tb = tag.getBounds();
        shade.fillStyle(SHADE.color, SHADE.alpha).fillRoundedRect(Math.round(tb.x - SHADE.pad), Math.round(tb.y - SHADE.pad / 2),
            Math.round(tb.width + 2 * SHADE.pad), Math.round(tb.height + SHADE.pad), SHADE.radius);
        const words = [...logo, tag];
        if (img.cta) {
            const ctaY = tagY + img.cta.gap + img.cta.size;
            const label = scene.add.text(img.logo.x, ctaY, CTA.text, { ...style(img.cta.size, 0), color: CTA.color }).setOrigin(0.5).setDepth(TEXT_DEPTH + 1).setScrollFactor(0);
            const w = Math.round(label.width) + 2 * CTA.padX, h = Math.round(label.height) + 2 * CTA.padY;
            const panel = fixed(scene.add.graphics());
            panel.fillStyle(CTA.panel, CTA.panelAlpha).fillRoundedRect(Math.round(img.logo.x - w / 2), Math.round(ctaY - h / 2), w, h, CTA.radius);
            panel.lineStyle(1, colorOf(CTA.color), 1).strokeRoundedRect(Math.round(img.logo.x - w / 2) + 0.5, Math.round(ctaY - h / 2) + 0.5, w - 1, h - 1, CTA.radius);
            words.push(label);
        }
        // Anything of the level peeking through the words (a feather behind the tagline) is left out.
        const cam = scene.cameras.main;
        for (const o of scene.children.list) {
            if (words.includes(o) || o.type !== 'Sprite' || !o.getBounds) continue;
            const b = o.getBounds();
            b.x -= cam.scrollX * o.scrollFactorX; b.y -= cam.scrollY * o.scrollFactorY;
            const hits = r => r.x < b.right && b.x < r.right && r.y < b.bottom && b.y < r.bottom;
            if (words.some(w => hits(w.getBounds()))) o.setVisible(false);
        }
    }, { img, art: ART, CTA, TAGLINE, FONT, TEXT_DEPTH, SHADE, LANGUAGE, POSE, BIRD });
    await page.evaluate(() => window.__game.wait(100));
    await page.evaluate(() => window.__game.game.loop.sleep());           // hold the frame (the idle cat)
    const s = img.scale, c = img.crop;
    await page.screenshot({ path: img.file, clip: { x: c.x * s, y: c.y * s, width: c.w * s, height: c.h * s } });
    console.log(`${img.file}  ${c.w * s}×${c.h * s}`, errors.length ? errors : '');
    await page.close();
}
await browser.close();
