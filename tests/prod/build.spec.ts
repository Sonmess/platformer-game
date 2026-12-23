import { readdirSync } from 'node:fs';
import { test, expect, type CDPSession, type Page } from '@playwright/test';
import { GAME, SETTINGS, TAP, TITLE, TOUCH } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { fitScreen, touchLayout } from '../../src/core/touchLayout';
import { PROD_BASE } from '../../playwright.prod.config';

// The production build as a player gets it (M9 step 5): served from a sub-folder, on a phone held sideways. There is no
// test API in it, so the checks are what the page shows and says: its name and icons, no errors, no missing files, and
// the first steps of a level by touch (screenshots are attached to the report).

const IGNORED = ['GL Driver Message', 'The AudioContext was not allowed to start'];
const ASSETS_LOADED_MS = 4000;          // wall clock: without the test API there is no game time to wait on
/**
 * What a player downloads, uncompressed (M11: OGG + MP3 instead of WAV; it was ~13 MB with WAV). 4 MB until M14 (seven
 * levels: 4.26 MB); raised to 6 MB with room for one more level.
 */
const DOWNLOAD_LIMIT_BYTES = 6 * 1024 * 1024;

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

/** Game pixels → page pixels (the canvas is letterboxed). */
async function toPage (page: Page, x: number, y: number)
{
    const r = await page.evaluate(() => { const b = document.querySelector('canvas')!.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    return { x: r.x + x * r.w / GAME.WIDTH, y: r.y + y * r.h / GAME.HEIGHT };
}

/** Fingers on the screen (game pixels); [] lifts them all. */
async function fingers (page: Page, cdp: CDPSession, points: { x: number; y: number }[], type: 'touchStart' | 'touchMove' | 'touchEnd')
{
    const touchPoints = await Promise.all(points.map(async (p, i) => ({ ...(await toPage(page, p.x, p.y)), id: i + 1, radiusX: 4, radiusY: 4 })));
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}

test('the production build starts from a sub-folder and plays the start of level 1 by touch', async ({ page }, info) => {
    // The statistics (M17) go to /ingest, which only Vercel has: answer them here (tests/prod/analytics.spec.ts checks them).
    await page.route('**/ingest/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":1}' }));
    const problems: string[] = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORED.some(t => m.text().includes(t))) problems.push(m.text()); });
    page.on('pageerror', e => problems.push(String(e)));
    page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    const downloads: Promise<{ url: string; bytes: number }>[] = [];
    page.on('response', r => { if (r.ok()) downloads.push(r.body().then(b => ({ url: r.url(), bytes: b.length }), () => ({ url: r.url(), bytes: 0 }))); });

    await page.goto(PROD_BASE);
    await expect(page).toHaveTitle(TEXTS.sk.pageTitle);        // the game runs in Slovak here (locale sk-SK) and names the tab so
    await expect(page.locator('canvas').first()).toBeVisible();
    expect(await page.evaluate(() => 'window.__game' in window || '__game' in window)).toBe(false);   // dev only
    for (const rel of ['icon', 'apple-touch-icon']) {
        const href = await page.locator(`link[rel="${rel}"]`).getAttribute('href');
        expect((await page.request.get(new URL(href!, page.url()).href)).ok()).toBe(true);
    }
    // The web app manifest: added to a phone's home screen, the game opens full screen and sideways (on an iPhone the only
    // way to full screen); its icons are deployed too.
    const manifestUrl = new URL((await page.locator('link[rel="manifest"]').getAttribute('href'))!, page.url()).href;
    const manifest = await (await page.request.get(manifestUrl)).json();
    expect(manifest).toMatchObject({ name: 'Lost Cat', display: 'fullscreen', orientation: 'landscape', start_url: './' });
    for (const icon of manifest.icons) {
        const res = await page.request.get(new URL(icon.src, manifestUrl).href);
        expect(res.ok()).toBe(true);
        // A PNG's width and height sit at bytes 16–23: the file is as big as the manifest says.
        const png = await res.body();
        expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    }
    // Android installs the game as an app (not just a shortcut) only with a 192 and a 512 px icon; a maskable one makes
    // its adaptive icon (cut to a circle) without a white rim.
    const sizes = (purpose: string) => manifest.icons.filter((i: { purpose?: string }) => (i.purpose ?? 'any') === purpose).map((i: { sizes: string }) => i.sizes);
    expect(sizes('any')).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(sizes('maskable')).toContain('512x512');
    // From an iPhone's home screen: a web app drawn edge to edge (under the status bar and the notch; style.css pads by
    // the safe area).
    expect(await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute('content')).toBe('yes');
    expect(await page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').getAttribute('content')).toBe('black-translucent');
    expect(await page.locator('meta[name="viewport"]').getAttribute('content')).toContain('viewport-fit=cover');
    // The link card: an absolute address (social sites need one) to an image that is deployed with the game.
    const card = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(card).toMatch(/^https:\/\/.+\/og-image\.png$/);
    const image = await page.request.get(new URL('og-image.png', page.url()).href);
    expect(image.ok()).toBe(true);
    expect(image.headers()['content-type']).toContain('image/png');
    expect(await page.locator('meta[name="viewport"]').getAttribute('content')).toContain('user-scalable=no');

    // The page as search engines and link cards read it (M10 step 4): English, a title of 50–60 characters and a
    // description of 120–160 (the game itself switches lang and the tab title to the player's language once it runs).
    const html = await (await page.request.get(page.url())).text();
    expect(html).toMatch(/<html lang="en">/);
    const title = html.match(/<title>([^<]*)<\/title>/)![1];
    const meta = (attr: string, name: string) => html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];
    expect(title.length).toBeGreaterThanOrEqual(50);
    expect(title.length).toBeLessThanOrEqual(60);
    const description = meta('name', 'description')!;
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
    for (const [attr, name] of [['property', 'og:title'], ['name', 'twitter:title']]) expect(meta(attr, name)).toBe(title);
    for (const [attr, name] of [['property', 'og:description'], ['name', 'twitter:description']]) expect(meta(attr, name)).toBe(description);
    expect(meta('property', 'og:locale')).toBe('en_US');
    expect(meta('property', 'og:locale:alternate')).toBe('sk_SK');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(0, 0, 0)');

    await page.waitForTimeout(ASSETS_LOADED_MS);
    await page.screenshot({ path: info.outputPath('title.png') });
    await info.attach('title', { path: info.outputPath('title.png'), contentType: 'image/png' });

    // Tap Play (the first tap may ask for full screen first; a headless browser refuses it, so leave it if granted).
    const play = await toPage(page, GAME.WIDTH / 2, TITLE.MENU.PLAY_Y);
    await page.touchscreen.tap(play.x, play.y);
    await page.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : undefined);
    await page.waitForTimeout(1500);
    // The story's intro (M12): each tap shows a sentence whole, the next tap goes on (three sentences).
    await page.screenshot({ path: info.outputPath('story.png') });
    await info.attach('story', { path: info.outputPath('story.png'), contentType: 'image/png' });
    const middle = await toPage(page, GAME.WIDTH / 2, GAME.HEIGHT / 3);
    for (let i = 0; i < 2 * TEXTS.sk.story.intro.length; i++) {
        await page.touchscreen.tap(middle.x, middle.y);
        await page.waitForTimeout(300);
    }
    await page.waitForTimeout(1500);
    // Level 1's opening (the cat wakes up in the thicket): the skip button (▶▶|, M19) in the top-right corner skips it.
    await page.screenshot({ path: info.outputPath('opening.png') });
    await info.attach('opening', { path: info.outputPath('opening.png'), contentType: 'image/png' });
    const skip = await toPage(page, GAME.WIDTH - TAP.SKIP.MARGIN - TAP.SKIP.W / 2, TAP.SKIP.LEVEL_TOP + TAP.SKIP.H / 2);
    await page.touchscreen.tap(skip.x, skip.y);
    await page.waitForTimeout(1000);

    // Run right on the cross, jump on the way.
    const cdp = await page.context().newCDPSession(page);
    const { dpad, buttons } = touchLayout(TOUCH.SPEC, fitScreen(844, 390, GAME.WIDTH, GAME.HEIGHT));     // the viewport above
    const right = { x: dpad.x + dpad.r * 0.75, y: dpad.y }, jump = { x: buttons.jump.x, y: buttons.jump.y };
    await fingers(page, cdp, [right], 'touchStart');
    await page.waitForTimeout(800);
    await fingers(page, cdp, [right, jump], 'touchStart');                          // a second thumb on jump
    await page.waitForTimeout(300);
    await fingers(page, cdp, [right], 'touchEnd');
    await page.waitForTimeout(800);
    await fingers(page, cdp, [], 'touchEnd');
    await page.waitForTimeout(300);
    await page.screenshot({ path: info.outputPath('level.png') });
    await info.attach('level', { path: info.outputPath('level.png'), contentType: 'image/png' });

    expect(problems).toEqual([]);

    // M11: the build ships no WAV; the browser fetches one format of each sound (Chromium: OGG) and stays under the limit.
    const files = readdirSync('dist', { recursive: true }).map(String);
    expect(files.filter(f => f.endsWith('.wav'))).toEqual([]);
    const got = await Promise.all(downloads);
    const audio = got.filter(d => /.(ogg|mp3|wav)$/.test(new URL(d.url).pathname));
    expect(audio.length).toBeGreaterThan(40);
    expect(audio.filter(d => !d.url.endsWith('.ogg'))).toEqual([]);
    const total = got.reduce((s, d) => s + d.bytes, 0);
    info.annotations.push({ type: 'downloaded', description: `${(total / 1024 / 1024).toFixed(2)} MB in ${got.length} files` });
    expect(total).toBeLessThan(DOWNLOAD_LIMIT_BYTES);
});


test('the link ?story chooses the story difficulty in production too, saves it and leaves the address (2026-12-23)', async ({ page }) => {
    await page.route('**/ingest/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":1}' }));
    await page.goto(`${PROD_BASE}?story`);
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) ?? '{}').difficulty === 'story', SETTINGS.STORAGE_KEY);
    const url = new URL(page.url());
    expect(url.search).toBe('');
    expect(url.pathname).toBe(PROD_BASE);
});
