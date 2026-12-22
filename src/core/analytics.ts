// Anonymous play statistics (M17, ADR 0023): which bus events become which records and with what properties, the
// properties every record carries, the queue that collects records into batches, the session id and the time the game
// was in view. Phaser-free; unit-tested in tests/unit/analytics.test.ts. The game never calls this:
// src/systems/Analytics.ts feeds it the bus's events and the page's, and hands the batches on to be sent.
//
// What goes out is only what happens in the game (docs/gameplan.md, Milestone 17, "Katalóg udalostí"): no player id
// (the session id lives in memory and is new on every page load), nothing about the player and nothing about the device
// but desktop | mobile, no clock time of the player's (the server stamps the time; `t` counts from the session's start).
import type { Difficulty, Language } from './settings';

/** The records the game sends (the must-have events of the catalogue and the golden fish). */
export const ANALYTICS_EVENTS = ['game_start', 'game_leave', 'level_start', 'level_complete', 'death', 'game_over', 'game_over_choice',
    'checkpoint', 'level_quit', 'level_restart', 'ending', 'treasure'] as const;
export type AnalyticsEvent = typeof ANALYTICS_EVENTS[number];

/**
 * The bus events statistics listen to (the values of `EV` in src/core/events.ts, which needs Phaser). `game_leave` comes
 * from the page (`visibilitychange`, `pagehide`), not from the bus: `leaveRecord()`.
 */
export type AnalyticsBusEvent = 'game:ready' | 'level:start' | 'level:complete' | 'player:die' | 'game:over' | 'gameover:choice'
    | 'checkpoint:reach' | 'buoy:pass' | 'chase:checkpoint' | 'level:quit' | 'level:restart' | 'home:door-shut' | 'treasure:collect';
export const ANALYTICS_BUS_EVENTS: readonly AnalyticsBusEvent[] = ['game:ready', 'level:start', 'level:complete', 'player:die', 'game:over',
    'gameover:choice', 'checkpoint:reach', 'buoy:pass', 'chase:checkpoint', 'level:quit', 'level:restart', 'home:door-shut', 'treasure:collect'];

export type PropValue = string | number | boolean | null;
export type Props = Record<string, PropValue>;

export interface AnalyticsRecord
{
    event: AnalyticsEvent;
    props: Props;
}

export type Device = 'desktop' | 'mobile';
export type LevelKind = 'platform' | 'river' | 'chase';
export type LeaveReason = 'hidden' | 'pagehide';

/** What the game is like when the event comes (read from the run state by the system). */
export interface AnalyticsSnapshot
{
    /** The key of the scene in front ('Title', 'Game', 'Pause' …). */
    scene: string;
    /** The level being played: its id, number and kind; null outside a level. */
    level: string | null;
    n: number | null;
    kind: LevelKind | null;
    /** The letter of the section the cat is in (A = start → first checkpoint …); null outside a level. */
    section: string | null;
    /** Time in this level so far (`state.timeMs`) and its deaths. */
    levelMs: number;
    deaths: number;
    /** Lives now and at the level's start. */
    lives: number;
    livesStart: number;
    /** Feathers (count and points) and golden fish of this level. */
    feathers: number;
    feathersTotal: number;
    points: number;
    treasures: number;
    treasuresTotal: number;
    /** The run: points of finished levels, its time, the easiest difficulty it was played on. */
    runPoints: number;
    runTimeMs: number;
    runDiff: Difficulty;
    /** The game's volume steps. */
    music: number;
    sfx: number;
}

/** Properties every record carries (read when the record is made: the language or difficulty may change). */
export interface CommonProps
{
    /** The session id (`sessionId()`), kept in memory only. */
    sid: string;
    /** The game's version (`GAME_VERSION`). */
    v: string;
    lang: Language;
    diff: Difficulty;
    device: Device;
}

const num = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;
const str = (value: unknown): string | null => typeof value === 'string' ? value : null;

const CHOICES: readonly string[] = ['retry', 'title'];

/** The record a bus event makes, with its own properties (the common ones come in `stamp()`); null = nothing to send. */
export function recordFor (event: AnalyticsBusEvent, payload: Record<string, unknown>, snap: AnalyticsSnapshot): AnalyticsRecord | null
{
    const where = { level: snap.level, section: snap.section, levelMs: snap.levelMs, deaths: snap.deaths };
    switch (event) {
    case 'game:ready':
        return { event: 'game_start', props: { music: snap.music, sfx: snap.sfx } };
    case 'level:start':
        return { event: 'level_start', props: { level: snap.level, n: snap.n, entry: str(payload.entry), lives: snap.lives, runPoints: snap.runPoints } };
    case 'level:complete':
        return { event: 'level_complete', props: {
            level: snap.level,
            timeMs: num(payload.timeMs) ?? snap.levelMs,
            deaths: num(payload.deaths) ?? snap.deaths,
            feathers: num(payload.coins) ?? snap.feathers,
            feathersTotal: num(payload.coinsTotal) ?? snap.feathersTotal,
            points: snap.points,
            treasures: snap.treasures,
            treasuresTotal: snap.treasuresTotal,
            lives: snap.lives,
            livesStart: snap.livesStart
        } };
    case 'player:die': {
        // A platform level says where in tiles (col, row); the river and the bear's run send z along the way as y.
        const spot: Props = snap.kind === 'platform' ? { col: num(payload.col), row: num(payload.row) } : { z: num(payload.y) };
        return { event: 'death', props: {
            level: snap.level,
            section: str(payload.section) ?? snap.section,
            ...spot,
            cause: str(payload.cause),
            lives: num(payload.lives) ?? snap.lives,
            levelMs: snap.levelMs
        } };
    }
    case 'game:over':
        return { event: 'game_over', props: { level: snap.level, section: snap.section, timeMs: num(payload.timeMs) ?? snap.levelMs, deaths: snap.deaths } };
    case 'gameover:choice': {
        const choice = str(payload.choice);
        return choice !== null && CHOICES.includes(choice) ? { event: 'game_over_choice', props: { level: snap.level, choice } } : null;
    }
    case 'checkpoint:reach':
    case 'buoy:pass':
    case 'chase:checkpoint':
        return { event: 'checkpoint', props: where };
    case 'level:quit':
        return { event: 'level_quit', props: where };
    case 'level:restart':
        return { event: 'level_restart', props: where };
    case 'home:door-shut':
        return { event: 'ending', props: { runTimeMs: snap.runTimeMs, runDiff: snap.runDiff, runPoints: snap.runPoints, lives: snap.lives } };
    case 'treasure:collect':
        return { event: 'treasure', props: { level: snap.level, id: str(payload.id), firstTime: payload.firstTime === true, levelMs: snap.levelMs } };
    }
}

/** The record of the page going out of view or away (`playMs` = time the game was in view, `PlayClock`). */
export function leaveRecord (reason: LeaveReason, playMs: number, snap: AnalyticsSnapshot): AnalyticsRecord
{
    return { event: 'game_leave', props: { playMs, scene: snap.scene, level: snap.level, section: snap.section, reason } };
}

/** A value fit to send: whole numbers, strings cut to `maxString`, nothing that is not a number, string, boolean or null. */
function clean (value: PropValue | undefined, maxString: number): PropValue | undefined
{
    if (value === undefined || value === null || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : null;
    if (typeof value === 'string') return value.slice(0, maxString);
    return undefined;
}

/** The record as it is sent: the common properties and `t` (ms since the session began) first, then its own; cleaned. */
export function stamp (record: AnalyticsRecord, common: CommonProps, t: number, maxString: number): AnalyticsRecord
{
    const props: Props = {};
    for (const [key, value] of Object.entries({ ...common, t, ...record.props })) {
        const fit = clean(value, maxString);
        if (fit !== undefined) props[key] = fit;
    }
    return { event: record.event, props };
}

/** The size of a batch's JSON in bytes (UTF-8). */
export function batchBytes (batch: readonly AnalyticsRecord[]): number
{
    return new TextEncoder().encode(JSON.stringify(batch)).length;
}

/** The queue's tuning (`ANALYTICS` in constants.ts). */
export interface QueueTuning
{
    batchSize: number;
    flushMs: number;
    maxQueue: number;
    maxBatchBytes: number;
}

/**
 * Records waiting to go out. `due()` says when a batch should go (enough records, or long enough since the last one),
 * `take()` gives the next batch (at most `batchSize` records and `maxBatchBytes`), `putBack()` returns a batch that
 * could not be sent (no network) to the front. Beyond `maxQueue` the oldest records drop out (`dropped` counts them).
 * Nothing is stored anywhere but here: what has not gone out when the page closes is lost.
 */
export class AnalyticsQueue
{
    private records: AnalyticsRecord[] = [];
    private lastSend: number;
    /** Records dropped because the queue was full. */
    dropped = 0;

    constructor (private readonly tuning: QueueTuning, now: number)
    {
        this.lastSend = now;
    }

    get size (): number
    {
        return this.records.length;
    }

    push (record: AnalyticsRecord): void
    {
        this.records.push(record);
        this.trim();
    }

    due (now: number): boolean
    {
        return this.size >= this.tuning.batchSize || (this.size > 0 && now - this.lastSend >= this.tuning.flushMs);
    }

    /** The next batch (empty when nothing waits); counts as a send for `due()`. */
    take (now: number): AnalyticsRecord[]
    {
        this.lastSend = now;
        const batch: AnalyticsRecord[] = [];
        while (batch.length < this.tuning.batchSize && this.records.length > 0) {
            const next = this.records[0];
            if (batch.length > 0 && batchBytes([...batch, next]) > this.tuning.maxBatchBytes) break;
            batch.push(next);
            this.records.shift();
        }
        return batch;
    }

    /** A batch that did not go out comes back in front of the newer records (and the oldest drop out if it is full). */
    putBack (batch: readonly AnalyticsRecord[]): void
    {
        this.records = [...batch, ...this.records];
        this.trim();
    }

    clear (): void
    {
        this.records = [];
    }

    private trim (): void
    {
        const over = this.records.length - this.tuning.maxQueue;
        if (over > 0) {
            this.records.splice(0, over);
            this.dropped += over;
        }
    }
}

/** A random session id (16 hex digits) from `random` (`crypto.getRandomValues`); kept in memory only. */
export function sessionId (random: (bytes: Uint8Array) => Uint8Array): string
{
    return [...random(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Desktop or mobile, from whether the main pointer is coarse (a finger: phones and tablets). */
export function deviceKind (coarsePointer: boolean): Device
{
    return coarsePointer ? 'mobile' : 'desktop';
}

/** The time the game was in view (the page hidden = the player is not playing). */
export class PlayClock
{
    private total = 0;
    private shownSince: number | null;

    constructor (now: number, visible: boolean)
    {
        this.shownSince = visible ? now : null;
    }

    show (now: number): void
    {
        if (this.shownSince === null) this.shownSince = now;
    }

    hide (now: number): void
    {
        if (this.shownSince !== null) {
            this.total += now - this.shownSince;
            this.shownSince = null;
        }
    }

    playMs (now: number): number
    {
        return this.total + (this.shownSince === null ? 0 : now - this.shownSince);
    }
}
