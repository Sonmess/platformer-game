// Where the statistics go (M17 step 5, ADR 0023): PostHog Cloud EU through the game's own address (`/ingest` on Vercel,
// vercel.json), without their library. Phaser-free and without browser globals (the transport is handed in), so it is
// unit-tested in tests/unit/posthog.test.ts.
import type { AnalyticsRecord } from './analytics';

/** A sink takes whole batches: `send()` while the page is up (true = gone or refused for good, false = try again later),
 *  `beacon()` as the page hides (true = handed to the browser, false = it stays in the queue). */
export interface AnalyticsSink
{
    send (batch: readonly AnalyticsRecord[]): Promise<boolean>;
    beacon (batch: readonly AnalyticsRecord[]): boolean;
}

/** What the sink needs from the browser: `fetch`, `navigator.sendBeacon` (if there is one) and `navigator.onLine`. */
export interface Transport
{
    fetch (url: string, init: { method: 'POST'; headers: Record<string, string>; body: string; keepalive: boolean }): Promise<{ status: number }>;
    beacon?: (url: string, body: Blob) => boolean;
    online (): boolean;
}

/** One event as PostHog's batch API takes it. */
export interface PostHogEvent
{
    event: string;
    properties: Record<string, string | number | boolean | null>;
}

/**
 * The body of `POST /batch/`: the project key and the events. Every event needs a `distinct_id`: it is the session id
 * (random, in memory, new on every page load), and `$process_person_profile: false` keeps PostHog from making a person of
 * it. No timestamp: the server stamps the batch when it arrives (`t` orders the events of one session).
 */
export function posthogBody (key: string, batch: readonly AnalyticsRecord[]): { api_key: string; batch: PostHogEvent[] }
{
    return {
        api_key: key,
        batch: batch.map(r => ({ event: r.event, properties: { ...r.props, distinct_id: String(r.props.sid ?? ''), $process_person_profile: false } }))
    };
}

/** What a response means for the batch: 2xx gone; 408, 429 and 5xx try again later; any other 4xx refused for good
 *  (sending it again would be refused again, so it is dropped). */
export function outcomeOf (status: number): 'sent' | 'retry' | 'dropped'
{
    if (status >= 200 && status < 300) return 'sent';
    if (status === 408 || status === 429 || status >= 500 || status === 0) return 'retry';
    return 'dropped';
}

/** PostHog's batch API at `url` (in production `/ingest/batch/`, the Vercel rewrite to eu.i.posthog.com). */
export class PostHogSink implements AnalyticsSink
{
    constructor (private readonly url: string, private readonly key: string, private readonly transport: Transport) {}

    async send (batch: readonly AnalyticsRecord[]): Promise<boolean>
    {
        if (!this.transport.online()) return false;
        try {
            const res = await this.transport.fetch(this.url, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(posthogBody(this.key, batch)), keepalive: false
            });
            return outcomeOf(res.status) !== 'retry';
        } catch {
            return false;           // no network, blocked by an ad blocker, the server unreachable: try again later
        }
    }

    /** As the page hides: the browser sends it even if the page is closed right after. Offline it waits in the queue. */
    beacon (batch: readonly AnalyticsRecord[]): boolean
    {
        if (!this.transport.online() || !this.transport.beacon) return false;
        const body = new Blob([JSON.stringify(posthogBody(this.key, batch))], { type: 'application/json' });
        return this.transport.beacon(this.url, body);
    }
}
