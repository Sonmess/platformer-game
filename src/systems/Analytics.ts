import Phaser from 'phaser';
import { ANALYTICS, LEVELS, TILE } from '../config/constants';
import { GAME_VERSION } from '../config/changelog';
import {
    ANALYTICS_BUS_EVENTS, AnalyticsQueue, PlayClock, deviceKind, leaveRecord, recordFor, sessionId, stamp,
    type AnalyticsBusEvent, type AnalyticsRecord, type AnalyticsSnapshot, type CommonProps, type LeaveReason, type LevelKind
} from '../core/analytics';
import { events } from '../core/events';
import { PostHogSink, type AnalyticsSink } from '../core/posthog';
import { sectionIndex, sectionLetter, tileAt } from '../core/sections';
import { playerSettings } from '../core/settings';
import { state } from '../core/state';

/** Dev and tests: batches stay in memory (nothing leaves the page); the test API reads them. */
class MemorySink implements AnalyticsSink
{
    batches = 0;

    send (): Promise<boolean>
    {
        this.batches++;
        return Promise.resolve(true);
    }

    beacon (): boolean
    {
        this.batches++;
        return true;
    }
}

/**
 * The sink of this build (M17 step 5): memory in dev (nothing ever leaves the dev server or the tests); in production
 * PostHog through `/ingest` when the build has a project key (`VITE_POSTHOG_KEY`, the Vercel project's variable),
 * else none: then the system does not start and nothing is made.
 */
function pickSink (): AnalyticsSink | null
{
    if (import.meta.env.DEV) return new MemorySink();
    const key = import.meta.env.VITE_POSTHOG_KEY;
    if (!key) return null;
    return new PostHogSink(ANALYTICS.ENDPOINT, key, {
        fetch: (url, init) => fetch(url, init),
        beacon: typeof navigator.sendBeacon === 'function' ? (url, body) => navigator.sendBeacon(url, body) : undefined,
        online: () => navigator.onLine !== false
    });
}

/** The scenes of a level, and those that show its end (the level is still the one being played). */
const LEVEL_SCENES = ['Game', 'River', 'Chase', 'LevelComplete', 'GameOver'];
/** The scenes a player can be "on", front-most first (overlays like Hud, Touch, Toast are not places). */
const PLACES = ['Pause', 'GameOver', 'LevelComplete', 'Ending', 'Story', 'Game', 'River', 'Chase', 'Title'];

/**
 * Anonymous play statistics (M17, ADR 0023): one for the whole game, started by Preload. Only listens to the bus (like
 * the sound, the effects and the badges) and to the page (`visibilitychange`, `pagehide`, `online`): it turns events
 * into records (`src/core/analytics.ts`), queues them and hands batches to the sink. Gameplay never calls it.
 */
class AnalyticsSystem
{
    private game: Phaser.Game | null = null;
    private sink: AnalyticsSink | null = null;
    private queue = new AnalyticsQueue({ batchSize: ANALYTICS.BATCH_SIZE, flushMs: ANALYTICS.FLUSH_MS, maxQueue: ANALYTICS.MAX_QUEUE, maxBatchBytes: ANALYTICS.MAX_BATCH_BYTES }, 0);
    private clock = new PlayClock(0, false);
    private sid = '';
    private t0 = 0;
    private device: CommonProps['device'] = 'desktop';
    /** Where the sections of the level being played start (level px on a platform level, z on the river / the run). */
    private starts: number[] = [];
    /** A `game_leave` was made since the page was last shown (pagehide after hidden makes no second one). */
    private left = false;
    /** A `fetch` is on its way (one at a time). */
    private sending = false;
    /** Every record made, newest last (dev log, test API). */
    readonly log: AnalyticsRecord[] = [];

    /** Starts listening, once (Preload calls it after the settings are loaded). Without a sink nothing happens. */
    start (game: Phaser.Game): void
    {
        if (this.game) return;
        this.sink = pickSink();
        if (!this.sink) return;
        this.game = game;
        const now = performance.now();
        this.t0 = now;
        this.queue = new AnalyticsQueue({ batchSize: ANALYTICS.BATCH_SIZE, flushMs: ANALYTICS.FLUSH_MS, maxQueue: ANALYTICS.MAX_QUEUE, maxBatchBytes: ANALYTICS.MAX_BATCH_BYTES }, now);
        this.clock = new PlayClock(now, document.visibilityState !== 'hidden');
        this.sid = sessionId(bytes => crypto.getRandomValues(bytes));
        this.device = deviceKind(window.matchMedia?.('(pointer: coarse)').matches ?? false);
        for (const name of ANALYTICS_BUS_EVENTS) events.on(name, (payload: Record<string, unknown>) => this.onBus(name, payload ?? {}));
        document.addEventListener('visibilitychange', () => this.onVisibility());
        window.addEventListener('pagehide', () => this.onPageHide());
        window.addEventListener('online', () => this.flush(false));
        window.setInterval(() => { if (this.queue.due(performance.now())) this.flush(false); }, ANALYTICS.CHECK_MS);
    }

    /** Listening (dev; production from step 5); records are made only while `enabled` too. */
    get on (): boolean
    {
        return this.game !== null;
    }

    /** The player lets the statistics go (Settings, M17 step 4): off = nothing is recorded or sent. */
    get enabled (): boolean
    {
        return playerSettings.stats;
    }

    /** The setting changed (`toggleStats()`): switched off, whatever waits is dropped and never sent. */
    refresh (): void
    {
        if (!this.enabled) this.queue.clear();
    }

    get queued (): number
    {
        return this.queue.size;
    }

    get dropped (): number
    {
        return this.queue.dropped;
    }

    get batches (): number
    {
        return this.sink instanceof MemorySink ? this.sink.batches : 0;
    }

    private onBus (name: AnalyticsBusEvent, payload: Record<string, unknown>): void
    {
        if (name === 'level:start') this.starts = Array.isArray(payload.starts) ? payload.starts.filter((s): s is number => typeof s === 'number') : [];
        const record = recordFor(name, name === 'player:die' ? this.deathSpot(payload) : payload, this.snapshot());
        if (record) this.add(record);
    }

    /** Where the cat died: the section by its position; on a platform level also the tile column and row. */
    private deathSpot (payload: Record<string, unknown>): Record<string, unknown>
    {
        const x = Number(payload.x), y = Number(payload.y);
        if (this.kind() === 'platform') return { ...payload, section: sectionLetter(sectionIndex(this.starts, x)), col: tileAt(x, TILE), row: tileAt(y, TILE) };
        return { ...payload, section: sectionLetter(sectionIndex(this.starts, y)) };
    }

    private onVisibility (): void
    {
        const now = performance.now();
        if (document.visibilityState === 'hidden') {
            this.clock.hide(now);
            this.leave('hidden');
            this.flush(true);
        } else {
            this.clock.show(now);
            this.left = false;
        }
    }

    private onPageHide (): void
    {
        this.clock.hide(performance.now());
        this.leave('pagehide');
        this.flush(true);
    }

    private leave (reason: LeaveReason): void
    {
        if (this.left) return;
        this.left = true;
        this.add(leaveRecord(reason, this.clock.playMs(performance.now()), this.snapshot()));
    }

    private add (record: AnalyticsRecord): void
    {
        if (!this.enabled) return;          // switched off: nothing is made (the level's section starts are still kept)
        const now = performance.now();
        const sent = stamp(record, this.common(), now - this.t0, ANALYTICS.MAX_STRING);
        if (import.meta.env.DEV) {
            this.log.push(sent);
            if (this.log.length > ANALYTICS.DEV_LOG_MAX) this.log.splice(0, this.log.length - ANALYTICS.DEV_LOG_MAX);
        }
        this.queue.push(sent);
        if (this.queue.due(now)) this.flush(false);
    }

    /**
     * Sends what waits, batch by batch; a batch that cannot go comes back to the front of the queue and waits for the
     * next try (the next due batch, `online`, the page hiding). `beacon`: the page is hiding, everything goes at once
     * through `sendBeacon`; otherwise one `fetch` at a time.
     */
    private flush (beacon: boolean): void
    {
        const sink = this.sink;
        if (!sink) return;
        if (!this.enabled) { this.queue.clear(); return; }
        if (beacon) {
            while (this.queue.size > 0) {
                const batch = this.queue.take(performance.now());
                if (!sink.beacon(batch)) { this.queue.putBack(batch); return; }
            }
            return;
        }
        if (this.sending) return;
        this.sending = true;
        void (async () => {
            try {
                while (this.queue.size > 0 && this.enabled) {
                    const batch = this.queue.take(performance.now());
                    if (!await sink.send(batch)) { this.queue.putBack(batch); return; }
                }
            } finally {
                this.sending = false;
            }
        })();
    }

    private common (): CommonProps
    {
        return { sid: this.sid, v: GAME_VERSION, lang: playerSettings.language, diff: playerSettings.difficulty, device: this.device };
    }

    /** A scene that has started and not stopped (creating, running, paused or asleep). */
    private live (key: string): boolean
    {
        const status = this.game?.scene.getScene(key)?.sys.settings.status ?? Phaser.Scenes.PENDING;
        return status >= Phaser.Scenes.CREATING && status <= Phaser.Scenes.SLEEPING;
    }

    private inLevel (): boolean
    {
        return LEVEL_SCENES.some(key => this.live(key));
    }

    private kind (): LevelKind | null
    {
        return this.inLevel() ? LEVELS[state.level - 1]?.kind ?? null : null;
    }

    private snapshot (): AnalyticsSnapshot
    {
        const inLevel = this.inLevel();
        const def = inLevel ? LEVELS[state.level - 1] : undefined;
        const kind = def?.kind ?? null;
        const along = kind === 'platform' ? state.checkpoint.x : state.checkpoint.y;
        const running = (key: string) => this.live(key) && !this.game!.scene.isPaused(key);
        return {
            scene: PLACES.find(running) ?? PLACES.find(key => this.live(key)) ?? '',
            level: def?.id ?? null,
            n: def ? state.level : null,
            kind,
            section: def ? sectionLetter(sectionIndex(this.starts, along)) : null,
            levelMs: state.timeMs,
            deaths: state.deaths,
            lives: state.lives,
            livesStart: state.levelStart.lives,
            feathers: state.coins,
            feathersTotal: state.coinsTotal,
            points: state.points,
            treasures: state.treasures,
            treasuresTotal: state.treasuresTotal,
            runPoints: state.totalPoints,
            runTimeMs: state.totalTimeMs,
            runDiff: state.difficulty,
            music: playerSettings.music,
            sfx: playerSettings.sfx
        };
    }
}

export const analytics = new AnalyticsSystem();
