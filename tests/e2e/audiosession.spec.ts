import { test, expect } from '@playwright/test';

// 2026-12-19: on an iPhone the game made no sound with the silent switch on. Safari 17+ has `navigator.audioSession`;
// the game sets its type to 'playback' before any sound. Chromium has none, so the spec fakes Safari's object.

const IGNORED = ['GL Driver Message', 'The AudioContext was not allowed to start'];

test('the page asks for a playback audio session where the browser has one (Safari 17+)', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORED.some(t => m.text().includes(t))) problems.push(m.text()); });
    await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'audioSession', { configurable: true, value: { type: 'auto' } });
    });
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    expect(await page.evaluate(() => (navigator as Navigator & { audioSession: { type: string } }).audioSession.type)).toBe('playback');
    expect(problems).toEqual([]);
});

test('a browser without an audio session boots as before', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORED.some(t => m.text().includes(t))) problems.push(m.text()); });
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    expect(await page.evaluate(() => 'audioSession' in navigator)).toBe(false);
    expect(problems).toEqual([]);
});
