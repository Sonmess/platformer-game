// Promo pictures of the install cards (2026-12-23): the card the title shows on a phone (src/systems/homeHint.ts), on Android
// (the browser's install offer, here a fake `beforeinstallprompt`, as in tests/e2e/homehint.spec.ts) and on an iPhone
// (Share → Add to Home Screen), in Slovak → promo/install/:
//   android.png, iphone.png   1920 × 1080: the game's own screen, a 640 × 360 phone held sideways (Facebook)
//   instagram.png             1080 × 1350: both cards, cut close so they read on a phone, with a heading and the address (a post)
//   story.png                 1080 × 1920: the same, for a story (its top and bottom left empty for Instagram's own bars)
// Run with the dev server up (`npm run dev`; another port: `PORT=8082 node ...`): node tools/promo-install.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const DEV = `http://localhost:${process.env.PORT ?? 8080}`;
const OUT = 'promo/install';
const PHONES = {
    android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
};
const TEXT = { title: 'Daj si mačku na plochu', sub: 'Hra na celú obrazovku, bez obchodu s aplikáciami', android: 'Android', iphone: 'iPhone', url: 'lost-cat-game.vercel.app' };

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const [name, userAgent] of Object.entries(PHONES)) {
    const context = await browser.newContext({ userAgent, viewport: { width: 640, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'sk-SK' });
    const page = await context.newPage();
    await page.goto(`${DEV}/`);
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    if (name === 'android') await page.evaluate(() => {
        window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => {}, userChoice: new Promise(() => {}) }));
    });
    await page.waitForSelector('#home-hint .box, [data-kind] .box');
    await page.evaluate(() => window.__game.wait(6000));
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`${OUT}/${name}.png`);
    await context.close();
}

const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;
/** The part of each screen kept in the composed pictures (y, height in its 1920 × 1080; 1500 wide, centred), drawn at ZOOM. */
const CUT = { W: 1500, android: [200, 620], iphone: [120, 840] }, ZOOM = 0.62;
const phone = name => `<section><h2>${TEXT[name]}</h2><div class="screen" style="height: ${CUT[name][1] * ZOOM}px; background-image: url(${data(`${OUT}/${name}.png`, 'image/png')});
    background-position: ${-(1920 - CUT.W) / 2 * ZOOM}px ${-CUT[name][0] * ZOOM}px"></div></section>`;
for (const [name, height, pad] of [['instagram', 1350, 44], ['story', 1920, 270]]) {
    const page = await browser.newPage({ viewport: { width: 1080, height } });
    await page.setContent(`<style>
        @font-face { font-family: Pixel; src: url(${data('public/assets/fonts/PixelifySans.ttf', 'font/ttf')}); }
        * { box-sizing: border-box; margin: 0; }
        body { height: ${height}px; padding: ${pad}px 0; background: #15102a; color: #fff; font-family: Pixel; text-align: center;
            display: flex; flex-direction: column; justify-content: space-between; align-items: center; }
        h1 { font-size: 82px; font-weight: 400; color: #ffe27a; line-height: 1; } .sub { font-size: 38px; margin-top: 14px; }
        h2 { font-size: 42px; font-weight: 400; color: #c8c0e8; margin-bottom: 8px; line-height: 1; }
        .screen { width: ${CUT.W * ZOOM}px; background-size: ${1920 * ZOOM}px; border-radius: 24px; box-shadow: 0 0 0 3px #4a4170; } .url { font-size: 52px; line-height: 1; }
    </style><header><h1>${TEXT.title}</h1><p class="sub">${TEXT.sub}</p></header>${phone('android')}${phone('iphone')}<p class="url">${TEXT.url}</p>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`${OUT}/${name}.png`);
}
await browser.close();
