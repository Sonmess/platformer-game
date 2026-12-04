import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { AUDIO } from '../../src/config/constants';
import type { Mp3Window } from '../../src/core/audioTrim';

// M11 step 3: sounds as OGG or MP3, loops without a gap. Chromium plays OGG, which comes back sample-exact; "?audio=mp3"
// (dev only) makes it load the MP3s instead, so the cutting of the encoder's delay and the loop's wrap can be checked here.

const IGNORED = ['GL Driver Message', 'The AudioContext was not allowed to start'];
const trim = JSON.parse(readFileSync('src/config/audio-trim.json', 'utf8')) as { rate: number; files: Record<string, Mp3Window> };
const files = trim.files;
/** A sound's length once the browser has decoded it at its own `rate` (±1 sample of rounding). */
const decoded = (url: string, rate: number) => files[url].samples * rate / trim.rate;
const tracks = (Object.values(AUDIO) as unknown[]).filter((v): v is { key: string; url: string } => typeof v === 'object' && v !== null && 'url' in v);
const sounds = [...Object.values(AUDIO.SFX), ...tracks];

async function boot (page: Page, query: string)
{
    const problems: string[] = [];
    page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !IGNORED.some(t => m.text().includes(t))) problems.push(m.text()); });
    await page.goto(`/${query}`);
    await page.waitForFunction(() => window.__game?.getState().scene === 'Title');
    // The levels' music loads in the background (M11 step 4): wait until all of it is in.
    await page.waitForFunction(n => window.__game!.audio().background.length === n, tracks.length - 1);
    return problems;
}

/** How well a loaded music buffer matches the OGG of the same track (lag found by search, SNR at that lag) and how big
 *  the step from its last sample to its first is, against its typical step (the seam of the loop). */
function compare (page: Page, key: string, url: string)
{
    return page.evaluate(async ([key, url]) => {
        const buf = window.__game!.game.cache.audio.get(key) as AudioBuffer;
        const bytes = await (await fetch(`${url}.ogg`)).arrayBuffer();
        const ref = (await new OfflineAudioContext(1, 1, buf.sampleRate).decodeAudioData(bytes)).getChannelData(0);
        const d = buf.getChannelData(0);
        let lag = 0, best = Infinity;
        const mid = Math.floor(ref.length / 2);
        for (let l = -1200; l <= 1200; l++) {
            let e = 0;
            for (let i = mid; i < mid + 20000; i += 5) e += (d[i + l] - ref[i]) ** 2;   // mid-track: no quiet intro
            if (e < best) { best = e; lag = l; }
        }
        let sig = 0, noise = 0, step = 0;
        for (let i = 0; i < ref.length; i++) { sig += ref[i] ** 2; noise += ((d[i] ?? 0) - ref[i]) ** 2; }
        for (let i = 1; i < d.length; i++) step += Math.abs(d[i] - d[i - 1]);
        // The seam: around it the MP3 must follow the OGG about as closely as anywhere else (no click, no hole); the
        // error is compared as RMS, since a loop may start and end quietly.
        const n = Math.min(d.length, ref.length);
        let seamNoise = 0;
        const W = 1024;
        for (let i = 0; i < W; i++) {
            for (const j of [i, n - 1 - i]) seamNoise += (d[j] - ref[j]) ** 2;
        }
        return {
            length: d.length, refLength: ref.length, lag,
            snr: 10 * Math.log10(sig / noise), error: Math.sqrt(noise / ref.length), seamError: Math.sqrt(seamNoise / (2 * W)),
            seamJump: Math.abs(d[0] - d[d.length - 1]) / (step / d.length)
        };
    }, [key, url] as const);
}

test('Chromium loads the OGG files: music exactly as long as the loop, nothing trimmed, no warnings', async ({ page }) => {
    const problems = await boot(page, '');
    const audio = await page.evaluate(() => window.__game!.audio());
    expect(audio.format).toBe('ogg');
    expect(audio.trimmed).toBe(0);
    for (const t of tracks) expect(Math.abs(audio.lengths[t.key] - decoded(t.url, audio.rate)), t.key).toBeLessThanOrEqual(1);
    for (const s of Object.values(AUDIO.SFX)) expect(audio.lengths[s.key], s.key).toBeGreaterThanOrEqual(decoded(s.url, audio.rate) - 1);
    expect(problems).toEqual([]);
});

test('with MP3 every sound is cut to its exact length, and each loop lines up with its OGG, also at the seam', async ({ page }) => {
    test.setTimeout(60_000);
    const problems = await boot(page, '?audio=mp3');
    const audio = await page.evaluate(() => window.__game!.audio());
    expect(audio.format).toBe('mp3');
    expect(audio.trimmed).toBe(sounds.length);
    for (const s of sounds) expect(Math.abs(audio.lengths[s.key] - decoded(s.url, audio.rate)), s.key).toBeLessThanOrEqual(1);
    for (const t of tracks) {
        const r = await compare(page, t.key, t.url);
        expect(r.lag, t.key).toBe(0);
        expect(Math.abs(r.length - r.refLength), t.key).toBeLessThanOrEqual(1);
        expect(r.snr, t.key).toBeGreaterThan(15);
        expect(r.seamError, `${t.key} at the seam`).toBeLessThan(2 * r.error);
        expect(r.seamJump, `${t.key} seam step`).toBeLessThan(4);
    }
    expect(problems).toEqual([]);
});
