import { test, expect, type Page } from '@playwright/test';
import { PROD_BASE, PROD_POSTHOG_KEY } from '../../playwright.prod.config';
import { ANALYTICS, SETTINGS } from '../../src/config/constants';
import { leaveRecord, recordFor, type AnalyticsSnapshot } from '../../src/core/analytics';

// The statistics in the production build (M17 step 5): built with a made-up PostHog key (playwright.prod.config.ts), the
// game sends its batches to /ingest/batch/ (on Vercel a rewrite to PostHog EU). Here every such request is caught and
// answered, nothing leaves the machine. No test API in this build: the page is hidden the way a browser does it.

const ASSETS_LOADED_MS = 4000;          // wall clock, as in build.spec.ts

/** What the title sends: the game's start, and leaving when the page hides; their properties come from the catalogue. */
const SNAP = { scene: 'Title', level: null, section: null, music: 10, sfx: 10 } as unknown as AnalyticsSnapshot;
const COMMON = ['sid', 'v', 'lang', 'diff', 'device', 't', 'distinct_id', '$process_person_profile'];
const ALLOWED: Record<string, string[]> = {
    game_start: [...COMMON, ...Object.keys(recordFor('game:ready', {}, SNAP)!.props)],
    game_leave: [...COMMON, ...Object.keys(leaveRecord('hidden', 0, SNAP).props)]
};

type Batch = { api_key: string; batch: { event: string; properties: Record<string, unknown> }[] };

/** Catches every request to /ingest (answering as PostHog does) and keeps its path and body. */
async function catchIngest (page: Page)
{
    const sent: { path: string; method: string; body: Batch }[] = [];
    await page.route('**/ingest/**', async route => {
        const req = route.request();
        sent.push({ path: new URL(req.url()).pathname, method: req.method(), body: JSON.parse(req.postData() ?? 'null') as Batch });
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":1}' });
    });
    return sent;
}

async function open (page: Page)
{
    await page.goto(PROD_BASE);
    await expect(page.locator('canvas')).toBeVisible();
    await page.waitForTimeout(ASSETS_LOADED_MS);
}

/** The page hidden (another tab, another app), as the browser tells it. */
const hide = (page: Page) => page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
});

test('hiding the page sends one batch to /ingest/batch/: the key, the start and the leaving, only catalogue properties', async ({ page }) => {
    const sent = await catchIngest(page);
    await open(page);
    expect(sent).toEqual([]);                               // a batch is 20 records or 30 s: nothing yet
    await hide(page);
    await expect.poll(() => sent.length).toBe(1);
    const [{ path, method, body }] = sent;
    expect(path).toBe(ANALYTICS.ENDPOINT);
    expect(method).toBe('POST');
    expect(body.api_key).toBe(PROD_POSTHOG_KEY);
    expect(body.batch.map(e => e.event)).toEqual(['game_start', 'game_leave']);
    const sid = body.batch[0].properties.sid;
    expect(sid).toMatch(/^[0-9a-f]{16}$/);
    for (const e of body.batch) {
        expect(Object.keys(e.properties).filter(k => !ALLOWED[e.event].includes(k)), e.event).toEqual([]);
        expect(e.properties).toMatchObject({ sid, distinct_id: sid, $process_person_profile: false, lang: 'sk', device: 'desktop' });
    }
    expect(body.batch[1].properties).toMatchObject({ reason: 'hidden', scene: 'Title' });
});

test('with the statistics switched off nothing is sent at all', async ({ page }) => {
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [SETTINGS.STORAGE_KEY, JSON.stringify({ stats: false })] as const);
    const sent = await catchIngest(page);
    const requests: string[] = [];
    page.on('request', r => { if (r.url().includes('/ingest')) requests.push(r.url()); });
    await open(page);
    await hide(page);
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.waitForTimeout(500);
    expect(sent).toEqual([]);
    expect(requests).toEqual([]);
});

test('offline the batch waits; back online it goes', async ({ page, context }) => {
    const sent = await catchIngest(page);
    await open(page);
    await context.setOffline(true);
    await hide(page);
    await page.waitForTimeout(1000);
    expect(sent).toEqual([]);
    await context.setOffline(false);                        // the page gets `online`
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0].body.batch.map(e => e.event)).toEqual(['game_start', 'game_leave']);
});
