import { describe, expect, it } from 'vitest';
import {
    ANALYTICS_BUS_EVENTS, ANALYTICS_EVENTS, AnalyticsQueue, PlayClock, batchBytes, deviceKind, leaveRecord, recordFor, sessionId, stamp,
    type AnalyticsRecord, type AnalyticsSnapshot, type CommonProps, type QueueTuning
} from '../../src/core/analytics';
import { ANALYTICS } from '../../src/config/constants';

const SNAP: AnalyticsSnapshot = {
    scene: 'Game', level: 'forest', n: 1, kind: 'platform', section: 'B', levelMs: 42000, deaths: 2, lives: 3, livesStart: 5,
    feathers: 14, feathersTotal: 30, points: 22, treasures: 1, treasuresTotal: 1, runPoints: 0, runTimeMs: 42000,
    runDiff: 'easy', music: 8, sfx: 10
};

const COMMON: CommonProps = { sid: '0123456789abcdef', v: '2.0.0', lang: 'sk', diff: 'normal', device: 'desktop' };

const TUNING: QueueTuning = { batchSize: ANALYTICS.BATCH_SIZE, flushMs: ANALYTICS.FLUSH_MS, maxQueue: ANALYTICS.MAX_QUEUE, maxBatchBytes: ANALYTICS.MAX_BATCH_BYTES };

const rec = (i: number): AnalyticsRecord => ({ event: 'death', props: { i } });

describe('statistics: which bus events become which records', () => {
    it('makes a catalogued record of every bus event it listens to', () => {
        const payloads: Record<string, Record<string, unknown>> = { 'gameover:choice': { choice: 'retry' } };
        for (const event of ANALYTICS_BUS_EVENTS) {
            const record = recordFor(event, payloads[event] ?? {}, SNAP);
            expect(record, event).not.toBeNull();
            expect(ANALYTICS_EVENTS).toContain(record!.event);
        }
    });

    it('covers the whole catalogue (game_leave comes from the page)', () => {
        const made = new Set(ANALYTICS_BUS_EVENTS.map(e => recordFor(e, { choice: 'title' }, SNAP)!.event));
        made.add(leaveRecord('hidden', 1000, SNAP).event);
        expect([...made].sort()).toEqual([...ANALYTICS_EVENTS].sort());
    });

    it('game start: the volume steps only', () => {
        expect(recordFor('game:ready', {}, SNAP)).toEqual({ event: 'game_start', props: { music: 8, sfx: 10 } });
    });

    it('level start: which level, how it was entered, lives and points so far', () => {
        expect(recordFor('level:start', { entry: 'retry' }, SNAP)!.props)
            .toEqual({ level: 'forest', n: 1, entry: 'retry', lives: 3, runPoints: 0 });
    });

    it('level complete: time, deaths, feathers from the event, the rest from the run state', () => {
        expect(recordFor('level:complete', { coins: 15, coinsTotal: 30, deaths: 1, timeMs: 61234 }, SNAP)!.props).toEqual({
            level: 'forest', timeMs: 61234, deaths: 1, feathers: 15, feathersTotal: 30, points: 22, treasures: 1, treasuresTotal: 1,
            lives: 3, livesStart: 5
        });
    });

    it('death on a platform level: section, column, row, cause, lives left', () => {
        expect(recordFor('player:die', { x: 3360, y: 400, cause: 'pit', lives: 2, section: 'C', col: 105, row: 12 }, SNAP)!.props)
            .toEqual({ level: 'forest', section: 'C', col: 105, row: 12, cause: 'pit', lives: 2, levelMs: 42000 });
    });

    it('death on the river or in the bear\'s run: z along the way (sent as y), no column', () => {
        const river: AnalyticsSnapshot = { ...SNAP, level: 'river', n: 6, kind: 'river' };
        const props = recordFor('player:die', { x: 1.5, y: 1234, cause: 'crash', lives: 0 }, river)!.props;
        expect(props).toEqual({ level: 'river', section: 'B', z: 1234, cause: 'crash', lives: 0, levelMs: 42000 });
        expect(props).not.toHaveProperty('col');
    });

    it('game over, its choice, checkpoints, quitting from the pause, the level again from the pause', () => {
        expect(recordFor('game:over', { timeMs: 50000 }, SNAP)).toEqual({ event: 'game_over', props: { level: 'forest', section: 'B', timeMs: 50000, deaths: 2 } });
        expect(recordFor('gameover:choice', { choice: 'retry' }, SNAP)).toEqual({ event: 'game_over_choice', props: { level: 'forest', choice: 'retry' } });
        expect(recordFor('gameover:choice', { choice: 'something' }, SNAP)).toBeNull();
        const where = { level: 'forest', section: 'B', levelMs: 42000, deaths: 2 };
        for (const event of ['checkpoint:reach', 'buoy:pass', 'chase:checkpoint'] as const) expect(recordFor(event, { x: 1, y: 2 }, SNAP)).toEqual({ event: 'checkpoint', props: where });
        expect(recordFor('level:quit', {}, SNAP)).toEqual({ event: 'level_quit', props: where });
        expect(recordFor('level:restart', {}, SNAP)).toEqual({ event: 'level_restart', props: where });
    });

    it('the ending: the whole run', () => {
        expect(recordFor('home:door-shut', { x: 1, y: 2 }, SNAP)!.props).toEqual({ runTimeMs: 42000, runDiff: 'easy', runPoints: 0, lives: 3 });
    });

    it('a golden fish: which one and whether for the first time', () => {
        expect(recordFor('treasure:collect', { id: 'level3:1', firstTime: true }, SNAP)!.props).toEqual({ level: 'forest', id: 'level3:1', firstTime: true, levelMs: 42000 });
        expect(recordFor('treasure:collect', { id: 'level3:1', firstTime: false }, SNAP)!.props.firstTime).toBe(false);
    });

    it('leaving: time in view, where the player was, why', () => {
        expect(leaveRecord('pagehide', 90500, SNAP)).toEqual({ event: 'game_leave', props: { playMs: 90500, scene: 'Game', level: 'forest', section: 'B', reason: 'pagehide' } });
    });
});

describe('statistics: what a record carries when it goes out', () => {
    it('only the common properties, t and its own: nothing about the player or the device but desktop | mobile', () => {
        const sent = stamp(recordFor('level:start', { entry: 'new' }, SNAP)!, COMMON, 1234, ANALYTICS.MAX_STRING);
        expect(Object.keys(sent.props).sort()).toEqual(['device', 'diff', 'entry', 'lang', 'level', 'lives', 'n', 'runPoints', 'sid', 't', 'v'].sort());
        expect(sent.props.device).toBe('desktop');
        expect(sent.props.t).toBe(1234);
    });

    it('whole numbers, cut strings, no undefined; non-finite numbers become null', () => {
        const sent = stamp({ event: 'death', props: { a: 12.6, b: 'x'.repeat(100), c: Number.NaN, d: null, e: true } }, COMMON, 10.4, 8);
        expect(sent.props).toMatchObject({ a: 13, b: 'xxxxxxxx', c: null, d: null, e: true, t: 10 });
        expect(sent.props.sid).toBe('01234567');     // the common ones are cut too
    });
});

describe('statistics: the queue and its batches', () => {
    it('a batch is due when enough records wait, or after FLUSH_MS when some do', () => {
        const q = new AnalyticsQueue(TUNING, 0);
        expect(q.due(ANALYTICS.FLUSH_MS * 2)).toBe(false);          // nothing waits
        q.push(rec(1));
        expect(q.due(ANALYTICS.FLUSH_MS - 1)).toBe(false);
        expect(q.due(ANALYTICS.FLUSH_MS)).toBe(true);
        for (let i = 2; i <= ANALYTICS.BATCH_SIZE; i++) q.push(rec(i));
        expect(q.due(1)).toBe(true);
    });

    it('takes at most BATCH_SIZE records, oldest first, and restarts the wait', () => {
        const q = new AnalyticsQueue(TUNING, 0);
        for (let i = 0; i < ANALYTICS.BATCH_SIZE + 5; i++) q.push(rec(i));
        const batch = q.take(5000);
        expect(batch).toHaveLength(ANALYTICS.BATCH_SIZE);
        expect(batch[0].props.i).toBe(0);
        expect(q.size).toBe(5);
        expect(q.due(5000 + ANALYTICS.FLUSH_MS - 1)).toBe(false);
        expect(q.take(6000).map(r => r.props.i)).toEqual([20, 21, 22, 23, 24]);
        expect(q.take(7000)).toEqual([]);
    });

    it('a batch that did not go out comes back in front of newer records', () => {
        const q = new AnalyticsQueue(TUNING, 0);
        q.push(rec(1)); q.push(rec(2));
        const batch = q.take(0);
        q.push(rec(3));
        q.putBack(batch);
        expect(q.take(0).map(r => r.props.i)).toEqual([1, 2, 3]);
    });

    it('keeps at most MAX_QUEUE records: the oldest drop out', () => {
        const q = new AnalyticsQueue(TUNING, 0);
        for (let i = 0; i < ANALYTICS.MAX_QUEUE + 7; i++) q.push(rec(i));
        expect(q.size).toBe(ANALYTICS.MAX_QUEUE);
        expect(q.dropped).toBe(7);
        expect(q.take(0)[0].props.i).toBe(7);
        q.putBack(Array.from({ length: 30 }, (_, i) => rec(1000 + i)));
        expect(q.size).toBe(ANALYTICS.MAX_QUEUE);
    });

    it('clear() empties it (statistics turned off)', () => {
        const q = new AnalyticsQueue(TUNING, 0);
        q.push(rec(1));
        q.clear();
        expect(q.size).toBe(0);
        expect(q.due(ANALYTICS.FLUSH_MS)).toBe(false);
    });

    it('a full batch of the largest records stays far under sendBeacon\'s 64 KB', () => {
        const long = 'x'.repeat(ANALYTICS.MAX_STRING * 4);
        const big = stamp({ event: 'level_complete', props: Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`key${i}`, long])) },
            { ...COMMON, sid: long, v: long }, 1e9, ANALYTICS.MAX_STRING);
        const q = new AnalyticsQueue(TUNING, 0);
        for (let i = 0; i < ANALYTICS.BATCH_SIZE; i++) q.push(big);
        const batch = q.take(0);
        expect(batch).toHaveLength(ANALYTICS.BATCH_SIZE);
        expect(batchBytes(batch)).toBeLessThan(ANALYTICS.MAX_BATCH_BYTES);
        expect(ANALYTICS.MAX_BATCH_BYTES).toBeLessThan(64 * 1024);
    });

    it('a batch stops before MAX_BATCH_BYTES (one record always goes)', () => {
        const q = new AnalyticsQueue({ ...TUNING, maxBatchBytes: 200 }, 0);
        for (let i = 0; i < 5; i++) q.push({ event: 'death', props: { pad: 'y'.repeat(80) } });
        const batch = q.take(0);
        expect(batch).toHaveLength(1);
        expect(q.size).toBe(4);
    });
});

describe('statistics: session id, device, time in view', () => {
    it('the session id: 16 hex digits from the random source', () => {
        const id = sessionId(bytes => { bytes.set([0, 1, 2, 171, 205, 239, 16, 255]); return bytes; });
        expect(id).toBe('000102abcdef10ff');
        expect(sessionId(bytes => crypto.getRandomValues(bytes))).toMatch(/^[0-9a-f]{16}$/);
    });

    it('desktop or mobile only', () => {
        expect(deviceKind(true)).toBe('mobile');
        expect(deviceKind(false)).toBe('desktop');
    });

    it('counts only the time the page was in view', () => {
        const clock = new PlayClock(1000, true);
        expect(clock.playMs(4000)).toBe(3000);
        clock.hide(5000);
        clock.hide(6000);                    // hidden twice: no change
        expect(clock.playMs(20000)).toBe(4000);
        clock.show(30000);
        clock.show(31000);                   // shown twice: counts from the first
        expect(clock.playMs(32000)).toBe(6000);
        expect(new PlayClock(0, false).playMs(5000)).toBe(0);
    });
});
