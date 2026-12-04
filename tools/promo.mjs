// Promo images (M9), drawn by the game itself: the end of the cave (level 2) with the moonlit way out, the cat running
// to it, and the name over it in the game's font. Run with the dev server up (`npm run dev`, it needs the test API):
//   node tools/promo.mjs
// → public/og-image.png (the card shown when a link is shared; deployed with the game, index.html points at it) and
//   promo/ (not deployed: the itch.io cover, a square logo, a wide banner).
// Each image is a window of the 480×270 game screen scaled up by a whole number, so pixels stay square and sharp.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const DEV = 'http://localhost:8080';
const GAME = { WIDTH: 480, HEIGHT: 270 };
const SCENE = { url: '/?play=2', catX: 3080, catY: 200, settleMs: 2500 };   // level 2, a few steps before the way out
const NAME = 'Lost Cat';
const TAGLINE = 'help her find a way home';
const CTA = { text: 'play free in your browser', color: '#ffe27a', panel: 0x000000, panelAlpha: 0.6, padX: 8, padY: 3, radius: 4 };   // the link card's call to action
const FONT = 'LostCatDigits, PixelifySans';
const TEXT_DEPTH = 1e6;                                         // over everything, the fireflies too

/** file, scale, the window kept (game px), where the words go (game px, centre of the name) and their sizes; `cta` = the
 *  call to action on a panel (only on the link card, where a click opens the game). */
const IMAGES = [
    { file: 'public/og-image.png', scale: 3, crop: { x: 80, y: 60, w: 400, h: 210 }, text: { x: 230, y: 96, name: 48, tag: 16, gap: 38 }, cta: { y: 166, size: 16 } },
    { file: 'promo/itch-cover.png', scale: 2, crop: { x: 165, y: 20, w: 315, h: 250 }, text: { x: 300, y: 78, name: 48, tag: 16, gap: 38 } },
    { file: 'promo/logo-square.png', scale: 2, crop: { x: 224, y: 14, w: 256, h: 256 }, text: { x: 322, y: 62, name: 40, tag: 13, gap: 32 } },
    { file: 'promo/banner.png', scale: 3, crop: { x: 0, y: 92, w: 480, h: 160 }, text: { x: 220, y: 126, name: 48, tag: 16, gap: 38 } }
];

mkdirSync('promo', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const img of IMAGES) {
    const page = await browser.newPage({ viewport: { width: GAME.WIDTH * img.scale, height: GAME.HEIGHT * img.scale } });
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text()); });
    await page.goto(DEV + SCENE.url);
    await page.waitForFunction(() => window.__game?.getState().player?.onGround === true);
    await page.evaluate(({ x, y }) => window.__game.teleport(x, y), { x: SCENE.catX, y: SCENE.catY });
    await page.evaluate(ms => window.__game.wait(ms), SCENE.settleMs);
    await page.evaluate(({ text, cta, CTA, NAME, TAGLINE, FONT, TEXT_DEPTH }) => {
        const g = window.__game.game;
        g.scene.getScene('Hud').sys.setVisible(false);
        const scene = g.scene.getScene('Game');
        const colorOf = hex => parseInt(hex.slice(1), 16);
        const style = (size, stroke) => ({ fontFamily: FONT, fontSize: `${size}px`, color: '#ffffff', align: 'center', stroke: '#000000', strokeThickness: stroke });
        const words = [
            scene.add.text(text.x, text.y, NAME, style(text.name, text.name / 6)),
            scene.add.text(text.x, text.y + text.gap, TAGLINE, style(text.tag, text.tag / 4))
        ].map(t => t.setOrigin(0.5).setDepth(TEXT_DEPTH).setScrollFactor(0));
        if (cta) {
            const label = scene.add.text(text.x, cta.y, CTA.text, { ...style(cta.size, 0), color: CTA.color }).setOrigin(0.5).setDepth(TEXT_DEPTH + 1).setScrollFactor(0);
            const w = Math.round(label.width) + 2 * CTA.padX, h = Math.round(label.height) + 2 * CTA.padY;
            const panel = scene.add.graphics().setDepth(TEXT_DEPTH).setScrollFactor(0);
            panel.fillStyle(CTA.panel, CTA.panelAlpha).fillRoundedRect(Math.round(text.x - w / 2), Math.round(cta.y - h / 2), w, h, CTA.radius);
            panel.lineStyle(1, colorOf(CTA.color), 1).strokeRoundedRect(Math.round(text.x - w / 2) + 0.5, Math.round(cta.y - h / 2) + 0.5, w - 1, h - 1, CTA.radius);
            words.push(label);
        }
        // Anything of the level peeking through the letters (a feather behind the tagline) is left out.
        const cam = scene.cameras.main;
        for (const o of scene.children.list) {
            if (words.includes(o) || o.type !== 'Sprite' || !o.getBounds) continue;
            const b = o.getBounds();
            b.x -= cam.scrollX * o.scrollFactorX; b.y -= cam.scrollY * o.scrollFactorY;
            const hits = r => r.x < b.right && b.x < r.right && r.y < b.bottom && b.y < r.bottom;
            if (words.some(w => hits(w.getBounds()))) o.setVisible(false);
        }
    }, { text: img.text, cta: img.cta ?? null, CTA, NAME, TAGLINE, FONT, TEXT_DEPTH });
    await page.evaluate(() => window.__game.wait(100));
    await page.evaluate(() => window.__game.game.loop.sleep());           // hold the frame (fireflies, the idle cat)
    const s = img.scale, c = img.crop;
    await page.screenshot({ path: img.file, clip: { x: c.x * s, y: c.y * s, width: c.w * s, height: c.h * s } });
    console.log(`${img.file}  ${c.w * s}×${c.h * s}`, errors.length ? errors : '');
    await page.close();
}
await browser.close();
