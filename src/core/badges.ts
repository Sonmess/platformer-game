// Badges (M18, ADR 0024): what earns which badge, and keeping the earned ones in the browser. Phaser-free; unit-tested
// in tests/unit/badges.test.ts. The game never calls this: src/systems/Badges.ts feeds it the bus's events.
import type { KeyValueStore } from './progress';
import { DIFFICULTIES, type Difficulty } from './settings';
import type { SkinId } from './skins';

/** The badges, in the order the Badges screen lists them (A–I of the gameplan; also the frames of badges.png). */
export const BADGE_IDS = ['bear-clean', 'sled-clean', 'home-easy', 'home-normal', 'home-hard', 'first-fish', 'all-fish', 'nine-lives', 'river-splash', 'feathers-100', 'feathers-1001'] as const;
export type BadgeId = typeof BADGE_IDS[number];
export const isBadgeId = (id: unknown): id is BadgeId => BADGE_IDS.includes(id as BadgeId);

/** The bus events badges listen to (the values of `EV` in src/core/events.ts, which needs Phaser). */
export type BadgeEvent = 'level:complete' | 'home:door-shut' | 'treasure:collect' | 'lives:change' | 'player:die' | 'coin:collect';
export const BADGE_EVENTS: readonly BadgeEvent[] = ['level:complete', 'home:door-shut', 'treasure:collect', 'lives:change', 'player:die', 'coin:collect'];

/** What the game is like when the event comes (read from the run state by the system). */
export interface BadgeSnapshot
{
    /** The id of the level being played (`LevelDef.id`). */
    level: string;
    /** The easiest difficulty this run has been played on (`state.difficulty`). */
    difficulty: Difficulty;
    /** Golden fish found so far (saved, this one included) and how many the game hides. */
    fishFound: number;
    fishTotal: number;
    /** Points of feathers in this run so far (the finished levels' and this one's: `state.totalPoints`). */
    runPoints: number;
}

/** The rules' constants (from `BADGES` in constants.ts). */
export interface BadgeRules
{
    /** A, K: a level finished without losing a life, and its badge (level id → badge). */
    cleanLevels: Readonly<Record<string, BadgeId>>;
    /** H: the first death in this level. */
    splashLevel: string;
    /** G: this many lives at once. */
    maxLives: number;
    /** I: feathers worth this many points in one run. */
    featherPoints: number;
    /** J: and this many (the whole game has 1037 on every difficulty, 2026-12-20). */
    allFeatherPoints: number;
    /** The skill badges, not earned on a run played on the story difficulty (endless lives, 2026-12-23). */
    notOnStory: readonly BadgeId[];
}

/** The finished game on `difficulty` gives its badge and those of the easier ones (hard: B, C and D); story has none of its own. */
const HOME: Partial<Record<Difficulty, BadgeId>> = { easy: 'home-easy', normal: 'home-normal', hard: 'home-hard' };

/**
 * The badges an event earns (earned before or not: the book sorts out the new ones). A run played on story (2026-12-23)
 * earns none of `rules.notOnStory` (the skill ones); the collecting ones (fish, the river splash, 100 points) it does.
 */
export function badgesFor (event: BadgeEvent, payload: Record<string, unknown>, snap: BadgeSnapshot, rules: BadgeRules): BadgeId[]
{
    const earned = earnedBy(event, payload, snap, rules);
    return snap.difficulty === 'story' ? earned.filter(id => !rules.notOnStory.includes(id)) : earned;
}

/** The badges an event earns, whatever the difficulty. */
function earnedBy (event: BadgeEvent, payload: Record<string, unknown>, snap: BadgeSnapshot, rules: BadgeRules): BadgeId[]
{
    switch (event) {
    case 'level:complete':
        return payload.deaths === 0 && rules.cleanLevels[snap.level] ? [rules.cleanLevels[snap.level]] : [];
    case 'home:door-shut':
        return DIFFICULTIES.slice(0, DIFFICULTIES.indexOf(snap.difficulty) + 1).flatMap(d => HOME[d] ?? []);
    case 'treasure:collect':
        return snap.fishTotal > 0 && snap.fishFound >= snap.fishTotal ? ['first-fish', 'all-fish'] : ['first-fish'];
    case 'lives:change':
        return typeof payload.lives === 'number' && payload.lives >= rules.maxLives ? ['nine-lives'] : [];
    case 'player:die':
        return snap.level === rules.splashLevel ? ['river-splash'] : [];
    case 'coin:collect':
        return snap.runPoints >= rules.allFeatherPoints ? ['feathers-100', 'feathers-1001']
            : snap.runPoints >= rules.featherPoints ? ['feathers-100'] : [];
    }
}

/** The badges earned so far; `grant` keeps the new ones and says which they were. */
export class BadgeBook
{
    private readonly earned = new Set<BadgeId>();

    constructor (earned: readonly BadgeId[] = [])
    {
        for (const id of earned) this.earned.add(id);
    }

    has (id: BadgeId): boolean
    {
        return this.earned.has(id);
    }

    /** The earned ones, in the list's order. */
    get list (): BadgeId[]
    {
        return BADGE_IDS.filter(id => this.earned.has(id));
    }

    /** Earns `ids`; returns the ones not earned before (in the list's order). */
    grant (ids: readonly BadgeId[]): BadgeId[]
    {
        const fresh = BADGE_IDS.filter(id => ids.includes(id) && !this.earned.has(id));
        for (const id of fresh) this.earned.add(id);
        return fresh;
    }

    clear (): void
    {
        this.earned.clear();
    }
}

/**
 * The badges stored under `key`, or null when nothing is stored there yet (a first visit, or progress cleared): the
 * caller then grants what the saved progress already shows. Unknown ids (another version of the game) are left out;
 * garbled data reads as none.
 */
export function loadBadges (store: KeyValueStore | null, key: string): BadgeId[] | null
{
    let raw: string | null;
    try {
        raw = store?.getItem(key) ?? null;
    } catch {
        return [];
    }
    if (raw === null || raw === '') return null;
    try {
        const data = JSON.parse(raw) as { got?: unknown };
        return Array.isArray(data?.got) ? BADGE_IDS.filter(id => (data.got as unknown[]).includes(id)) : [];
    } catch {
        return [];
    }
}

/** Stores the earned badges; a store that cannot be written changes nothing (they last for this visit only). */
export function saveBadges (store: KeyValueStore | null, key: string, version: number, earned: readonly BadgeId[]): void
{
    try {
        store?.setItem(key, JSON.stringify({ v: version, got: earned }));
    } catch {
        // Full or blocked storage: not remembered this time.
    }
}

/** What the saved progress already earned (no badges stored yet): the golden fish found in earlier visits. */
export function retroBadges (fishFound: number, fishTotal: number): BadgeId[]
{
    if (fishFound <= 0) return [];
    return fishTotal > 0 && fishFound >= fishTotal ? ['first-fish', 'all-fish'] : ['first-fish'];
}

/**
 * The ids of every golden fish in the game ("<map>:<n>", as Game names them: the n-th `treasure` object of the map's
 * object layer), from the platform levels' maps.
 */
export function fishIds (maps: readonly { key: string; map: unknown }[], layer: string, type: string): string[]
{
    const ids: string[] = [];
    for (const { key, map } of maps) {
        const layers = (map as { layers?: { name?: string; objects?: { type?: string }[] }[] }).layers ?? [];
        const objects = layers.find(l => l.name === layer)?.objects ?? [];
        objects.filter(o => o.type === type).forEach((_, i) => ids.push(`${key}:${i}`));
    }
    return ids;
}

/** The cats one may wear: the drawn one always, each reward once its badge is earned (in `skins` order). */
export function unlockedSkins (earned: readonly BadgeId[], rewards: Partial<Record<BadgeId, SkinId>>, skins: readonly SkinId[], always: SkinId): SkinId[]
{
    const got = new Set<SkinId>([always, ...earned.map(id => rewards[id]).filter((s): s is SkinId => !!s)]);
    return skins.filter(s => got.has(s));
}

/** The badge that rewards `skin` (none for the drawn cat). */
export const badgeFor = (skin: SkinId, rewards: Partial<Record<BadgeId, SkinId>>): BadgeId | null =>
    BADGE_IDS.find(id => rewards[id] === skin) ?? null;
