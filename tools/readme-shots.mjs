// Screenshots for the README (2026-12-18), taken from the game itself: the title screen and a moment of every level,
// in English. Run with the dev server up (`npm run dev`, it needs the test API; another port: `PORT=8081 node ...`):
//   node tools/readme-shots.mjs              → docs/images/<name>.png (not deployed with the game)
//   node tools/readme-shots.mjs forest dawn  → only those shots
//   OUT=some/dir node tools/readme-shots.mjs → elsewhere (e.g. to try other spots)
//   node tools/readme-shots.mjs "try=/?play=hill&at=B"  → an ad-hoc shot of that URL (settles SETTLE_MS); or a whole
//   shot as JSON: "try={\"url\":\"/?play=dawn\",\"teleport\":[3000,150],\"until\":\"s.boss.phase==='diving'\"}"
// Each shot starts a level at a section's checkpoint (`?play=<id>&at=<section>`, src/core/sections.ts), skips the
// level's opening scene, optionally moves the cat (`teleport` to world px, `hold` keys for ms of game time), waits
// `settleMs` of game time and then, if given, until `until` (an expression over the test API's state `s`) holds. Images are the 480×270 game screen at SCALE× (whole pixels, so the pixel art stays sharp).
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const DEV = `http://localhost:${process.env.PORT ?? 8080}`;
const OUT = process.env.OUT ?? 'docs/images';
const SCALE = 2;
const GAME = { WIDTH: 480, HEIGHT: 270 };

/** name → where and when: `url` (dev URL), `teleport` [x, y] world px, `hold` { keys, ms }, `settleMs` game ms after. */
const SHOTS = {
    title: { url: '/', settleMs: 4200 },                                   // the logo with the bird landed, the menu
    forest: { url: '/?play=forest&at=C', settleMs: 1500 },                 // hedgehogs, a moving platform
    cave: { url: '/?play=cave&at=C', settleMs: 1500 },                     // stalactites, crystals
    bear: { url: '/?play=bear&at=B', settleMs: 2500 },                     // the bear right behind the cat
    dusk: { url: '/?play=dusk&at=C', settleMs: 2000 },                     // the moon, a bat
    night: { url: '/?play=night&at=E', settleMs: 3500 },                   // the firefly's light, glowing mushrooms
    river: { url: '/?play=river&at=C', settleMs: 2500 },                   // the boat between the banks
    hill: { url: '/?play=hill&at=B', settleMs: 4000 },                     // spruces on the slope, the owl far off
    sled: { url: '/?play=sled&at=D', hold: { keys: ['right'], ms: 2500 }, settleMs: 200 },     // downhill into the forest
    // The owl fight before the cottage (arena cols 180–209): its claws stuck in the ground beside the cat.
    dawn: { url: '/?play=dawn&at=F', teleport: [3000, 150], settleMs: 500, until: "s.boss && s.boss.phase === 'stuck'" }
};

const SETTLE_MS = 2000;
const only = process.argv.slice(2);
for (const arg of only) {
    const [name, url] = arg.split(/=(.*)/s);
    if (url) SHOTS[name] = url.startsWith('{') ? { settleMs: SETTLE_MS, ...JSON.parse(url) } : { url, settleMs: SETTLE_MS };
}
const names = only.length ? only.map(a => a.split('=')[0]) : Object.keys(SHOTS);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const name of names) {
    const shot = SHOTS[name];
    if (!shot) throw new Error(`no shot "${name}" (${Object.keys(SHOTS).join(', ')})`);
    const page = await browser.newPage({ viewport: { width: GAME.WIDTH * SCALE, height: GAME.HEIGHT * SCALE }, locale: 'en-US' });
    const errors = [];
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('GL Driver')) errors.push(m.text()); });
    await page.goto(DEV + shot.url);
    if (shot.url === '/') {
        await page.waitForFunction(() => window.__game?.getState().title?.logo.birdPhase === 'perched');
    } else {
        await page.waitForFunction(() => ['Game', 'River', 'Chase'].includes(window.__game?.getState().scene ?? '') && window.__game.getState().hud != null);
        if (await page.evaluate(() => window.__game.getState().cutscene)) {
            await page.evaluate(() => window.__game.press(['back'], 50));       // the level's opening scene: skipped
            await page.waitForFunction(() => window.__game.getState().cutscene === null);
        }
        if (shot.teleport) await page.evaluate(([x, y]) => window.__game.teleport(x, y), shot.teleport);
        if (shot.hold) {
            await page.evaluate(keys => window.__game.hold(keys), shot.hold.keys);
            await page.evaluate(ms => window.__game.wait(ms), shot.hold.ms);
            await page.evaluate(keys => window.__game.release(keys), shot.hold.keys);
        }
    }
    await page.evaluate(ms => window.__game.wait(ms), shot.settleMs);
    if (shot.until) await page.waitForFunction(expr => new Function('s', `return (${expr});`)(window.__game.getState()), shot.until, { polling: 'raf', timeout: 30_000 });
    const file = `${OUT}/${name}.png`;
    await page.locator('canvas').screenshot({ path: file });
    console.log(`${file}${errors.length ? `  (console errors: ${errors.join(' | ')})` : ''}`);
    await page.close();
}
await browser.close();
