import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PostHogSink, outcomeOf, posthogBody, type Transport } from '../../src/core/posthog';
import type { AnalyticsRecord } from '../../src/core/analytics';
import { ANALYTICS, LEVEL_ORDER } from '../../src/config/constants';

// Where the statistics go (M17 step 5): PostHog's batch API through /ingest, with fetch while the page is up and
// sendBeacon as it hides. The transport is a fake here: no network.

const KEY = 'phc_test';
const BATCH: AnalyticsRecord[] = [
    { event: 'game_start', props: { sid: '0123456789abcdef', v: '2.0.0', lang: 'sk', diff: 'normal', device: 'desktop', t: 0, music: 10, sfx: 10 } },
    { event: 'death', props: { sid: '0123456789abcdef', t: 5000, level: 'forest', section: 'A', col: 51, row: 12, cause: 'pit' } }
];

type Sent = { url: string; body: string; keepalive?: boolean; type?: string };

/** A fake browser: `status` is what fetch answers (or 'throw' for no network); `beaconOk` what sendBeacon says. */
function fakeTransport (opts: { status?: number | 'throw'; beaconOk?: boolean; online?: boolean; noBeacon?: boolean } = {})
{
    const fetched: Sent[] = [], beacons: Sent[] = [];
    const t: Transport = {
        fetch: async (url, init) => {
            fetched.push({ url, body: init.body, keepalive: init.keepalive });
            if (opts.status === 'throw') throw new TypeError('Failed to fetch');
            return { status: opts.status ?? 200 };
        },
        beacon: opts.noBeacon ? undefined : (url, body) => {
            beacons.push({ url, body: '', type: body.type });
            return opts.beaconOk ?? true;
        },
        online: () => opts.online ?? true
    };
    return { t, fetched, beacons };
}

describe('PostHog: the batch body', () => {
    it('is the project key and the events; each has the session id as distinct_id and makes no person', () => {
        const body = posthogBody(KEY, BATCH);
        expect(body.api_key).toBe(KEY);
        expect(body.batch).toHaveLength(2);
        expect(body.batch[0]).toEqual({
            event: 'game_start',
            properties: { ...BATCH[0].props, distinct_id: '0123456789abcdef', $process_person_profile: false }
        });
        expect(body.batch[1].properties).toMatchObject({ cause: 'pit', col: 51, distinct_id: '0123456789abcdef' });
        expect(body).not.toHaveProperty('timestamp');               // the server stamps it
        expect(body.batch[0]).not.toHaveProperty('timestamp');
    });

    it('a response: 2xx gone, 408 / 429 / 5xx again later, any other 4xx dropped (it would be refused again)', () => {
        expect([200, 204].map(outcomeOf)).toEqual(['sent', 'sent']);
        expect([408, 429, 500, 503, 0].map(outcomeOf)).toEqual(['retry', 'retry', 'retry', 'retry', 'retry']);
        expect([400, 401, 413].map(outcomeOf)).toEqual(['dropped', 'dropped', 'dropped']);
    });
});

describe('PostHog: sending', () => {
    it('while the page is up: one fetch POST of the JSON body to the address; true when it went', async () => {
        const { t, fetched, beacons } = fakeTransport();
        expect(await new PostHogSink(ANALYTICS.ENDPOINT, KEY, t).send(BATCH)).toBe(true);
        expect(beacons).toEqual([]);
        expect(fetched).toHaveLength(1);
        expect(fetched[0].url).toBe('/ingest/batch');
        expect(JSON.parse(fetched[0].body)).toEqual(posthogBody(KEY, BATCH));
    });

    it('no network, a server error or "too many": false, so the batch goes back to the queue; a refused batch is not retried', async () => {
        expect(await new PostHogSink('/x', KEY, fakeTransport({ status: 'throw' }).t).send(BATCH)).toBe(false);
        expect(await new PostHogSink('/x', KEY, fakeTransport({ status: 503 }).t).send(BATCH)).toBe(false);
        expect(await new PostHogSink('/x', KEY, fakeTransport({ status: 429 }).t).send(BATCH)).toBe(false);
        expect(await new PostHogSink('/x', KEY, fakeTransport({ status: 400 }).t).send(BATCH)).toBe(true);
    });

    it('offline: nothing is tried, the batch waits (for `online`)', async () => {
        const { t, fetched, beacons } = fakeTransport({ online: false });
        const sink = new PostHogSink('/x', KEY, t);
        expect(await sink.send(BATCH)).toBe(false);
        expect(sink.beacon(BATCH)).toBe(false);
        expect(fetched).toEqual([]);
        expect(beacons).toEqual([]);
    });

    it('as the page hides: sendBeacon with a JSON blob, no fetch; refused or missing, the batch stays in the queue', () => {
        const ok = fakeTransport();
        expect(new PostHogSink('/ingest/batch', KEY, ok.t).beacon(BATCH)).toBe(true);
        expect(ok.beacons).toEqual([{ url: '/ingest/batch', body: '', type: 'application/json' }]);
        expect(ok.fetched).toEqual([]);
        expect(new PostHogSink('/x', KEY, fakeTransport({ beaconOk: false }).t).beacon(BATCH)).toBe(false);
        expect(new PostHogSink('/x', KEY, fakeTransport({ noBeacon: true }).t).beacon(BATCH)).toBe(false);
    });
});

describe('PostHog: the address on Vercel', () => {
    it('vercel.json rewrites /ingest/* to PostHog EU, so /ingest/batch reaches its batch API (no trailing slash)', () => {
        const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as { rewrites: { source: string; destination: string }[] };
        expect(config.rewrites).toContainEqual({ source: '/ingest/:path*', destination: 'https://eu.i.posthog.com/:path*' });
        expect(ANALYTICS.ENDPOINT.startsWith('/ingest/')).toBe(true);
        // "/ingest/batch/" is not rewritten by Vercel (404 on the live site, 2026-12-20); "/ingest/batch" reaches PostHog.
        expect(ANALYTICS.ENDPOINT.endsWith('/')).toBe(false);
    });
});

describe('PostHog: the dashboard queries (docs/vyvoj.md, M17 step 7)', () => {
    it('every level list in the SQL is LEVEL_ORDER, so a new level is not left out of a chart', () => {
        const doc = readFileSync('docs/vyvoj.md', 'utf8');
        const lists = [...doc.matchAll(/indexOf\(\[([^\]]*)\]/g)].map(m => m[1].split(',').map(s => s.trim().replace(/'/g, '')));
        expect(lists.length).toBeGreaterThanOrEqual(7);
        for (const list of lists) expect(list).toEqual([...LEVEL_ORDER]);
    });
});
