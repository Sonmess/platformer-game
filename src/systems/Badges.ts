import { BADGES, LEVEL, LEVELS, PLATFORM_LEVELS, PROGRESS } from '../config/constants';
import { LEVEL_MAPS } from '../levels';
import { BADGE_EVENTS, BadgeBook, badgesFor, fishIds, loadBadges, retroBadges, saveBadges, type BadgeEvent, type BadgeId } from '../core/badges';
import { EV, events } from '../core/events';
import { browserStore, loadFound } from '../core/progress';
import { state } from '../core/state';

/**
 * Badges (M18): one for the whole game, made by Preload. Only listens to the bus (like the sound and the effects): on
 * the events badges care about it reads the run state, keeps what is newly earned in the browser and tells the game
 * with `badge:unlock` (the Toast scene shows it). Gameplay never calls it.
 */
class BadgeSystem
{
    private readonly book = new BadgeBook();
    private readonly fish = fishIds(PLATFORM_LEVELS.map(l => ({ key: l.map, map: LEVEL_MAPS[l.map] })), LEVEL.OBJECT_LAYER, LEVEL.TREASURE_TYPE);
    private started = false;

    /** Loads the earned badges and starts listening (once; Preload calls it). */
    start (): void
    {
        if (this.started) return;
        this.started = true;
        this.load();
        for (const name of BADGE_EVENTS) events.on(name, (payload: Record<string, unknown>) => this.on(name, payload ?? {}));
    }

    /** The earned badges, in the list's order. */
    get earned (): BadgeId[]
    {
        return this.book.list;
    }

    has (id: BadgeId): boolean
    {
        return this.book.has(id);
    }

    /** Earns `ids` (dev test API too): the new ones are saved and announced. */
    grant (ids: readonly BadgeId[]): BadgeId[]
    {
        const fresh = this.book.grant(ids);
        if (!fresh.length) return fresh;
        saveBadges(browserStore(), BADGES.STORAGE_KEY, BADGES.VERSION, this.book.list);
        for (const id of fresh) events.emit(EV.BADGE_UNLOCK, { id });
        return fresh;
    }

    /** Dev only (`?badges=all`): earns `ids` and saves them, without popups. */
    grantQuietly (ids: readonly BadgeId[]): void
    {
        if (this.book.grant(ids).length) saveBadges(browserStore(), BADGES.STORAGE_KEY, BADGES.VERSION, this.book.list);
    }

    /** The progress was cleared (Settings): the badges go with it. */
    clear (): void
    {
        this.book.clear();
        try {
            browserStore()?.removeItem?.(BADGES.STORAGE_KEY);
        } catch {
            // Blocked storage: nothing was saved there anyway.
        }
    }

    /** From the browser; nothing stored yet = what the saved progress already earned (no popups for those). */
    private load (): void
    {
        const store = browserStore();
        const saved = loadBadges(store, BADGES.STORAGE_KEY);
        this.book.clear();
        if (saved) {
            this.book.grant(saved);
            return;
        }
        const retro = retroBadges(this.fishFound(), this.fish.length);
        this.book.grant(retro);
        if (retro.length) saveBadges(store, BADGES.STORAGE_KEY, BADGES.VERSION, this.book.list);
    }

    private fishFound (): number
    {
        const found = loadFound(browserStore(), PROGRESS.TREASURES_KEY);
        return this.fish.filter(id => found.includes(id)).length;
    }

    private on (name: BadgeEvent, payload: Record<string, unknown>): void
    {
        const snap = { level: LEVELS[state.level - 1]?.id ?? '', difficulty: state.difficulty, fishFound: this.fishFound(), fishTotal: this.fish.length, runPoints: state.totalPoints };
        this.grant(badgesFor(name, payload, snap, BADGES.RULES));
    }
}

export const badges = new BadgeSystem();
