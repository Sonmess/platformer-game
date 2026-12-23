// The player's settings (M8; touch controls M9, language M10, difficulty 2026-12-18): music and sound volume, kept in the browser like the progress. Phaser-free; unit-tested
// in tests/unit/settings.test.ts.
import type { KeyValueStore } from './progress';
import { isSkinId, type SkinId } from './skins';

/** The touch controls (M9): shown on touch screens only, always (e.g. to try them with a mouse), or never. */
export type TouchMode = 'auto' | 'always' | 'never';
export const TOUCH_MODES: readonly TouchMode[] = ['auto', 'always', 'never'];

/** How the touch buttons look (M19 step 4: all three liked, so the player picks): see-through white, dark with a gold
 *  edge like the menu's buttons, or only an outline. */
export type TouchLook = 'glass' | 'panel' | 'outline';
export const TOUCH_LOOKS: readonly TouchLook[] = ['glass', 'panel', 'outline'];

/** Where the touch cross is (M19 step 5b): fixed in the bottom-left corner, or floating (where the thumb lands). */
export type DpadMode = 'fixed' | 'float';
export const DPAD_MODES: readonly DpadMode[] = ['fixed', 'float'];

/** The game's languages (M10). */
export type Language = 'sk' | 'en';
export const LANGUAGES: readonly Language[] = ['sk', 'en'];

/**
 * How hard the game is (2026-12-18): it decides the lives of a new game and of a retry after the game was over. Story
 * (2026-12-23, after the first players, mostly children, could not get through some levels): endless lives (a death is
 * counted, no life is taken, the game is never over), otherwise tuned as easy. Easiest first (`easierOf`).
 */
export type Difficulty = 'story' | 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['story', 'easy', 'normal', 'hard'];

/** The difficulties with tuning of their own (lives, the owl's pace, the bear, map objects); story borrows one. */
export type Tuning = Exclude<Difficulty, 'story'>;

/** The tuning story is played with (the user, 2026-12-23: the easy difficulty's aids). */
export const STORY_TUNED_AS: Tuning = 'easy';

/** The tuning a difficulty is played with: its own, story's is `STORY_TUNED_AS`. */
export const tuningOf = (difficulty: Difficulty): Tuning => difficulty === 'story' ? STORY_TUNED_AS : difficulty;

/** Does a run on this difficulty have endless lives (story)? */
export const endlessLives = (difficulty: Difficulty): boolean => difficulty === 'story';

/**
 * The `?story` link (2026-12-23): whether the address's query (`location.search`) asks for the story difficulty (the
 * parameter `param` there, with any value or none), and the query without it, the other parameters as they were.
 */
export function storyLink (search: string, param: string): { story: boolean; search: string }
{
    const parts = search.replace(/^\?/, '').split('&').filter(p => p !== '');
    const isParam = (part: string) => decodeURIComponent(part.split('=')[0]) === param;
    const rest = parts.filter(p => !isParam(p));
    return { story: rest.length < parts.length, search: rest.length > 0 ? `?${rest.join('&')}` : '' };
}

/**
 * Is a map object in the level on this difficulty (2026-12-20)? Its Tiled string property `difficulty` lists the ones it
 * is there on, comma-separated ('easy,normal'); without the property (or an empty one) it is there on every difficulty.
 * Story also has what is there on its tuning (`tuningOf`: easy).
 */
export function onDifficulty (list: unknown, difficulty: Difficulty): boolean
{
    if (typeof list !== 'string' || list.trim() === '') return true;
    const on = list.split(',').map(d => d.trim());
    return on.includes(difficulty) || on.includes(tuningOf(difficulty));       // story: also what is there on easy
}

/** Volumes in steps (0 = silent … `steps` = full, the game's own mix), the touch controls, the language, the difficulty,
 *  the cat worn (M18: a skin, worn only while its badge is earned), whether anonymous statistics are sent (M17) and whether
 *  the touch buttons give a short buzz when pressed (M19, where the browser can vibrate), their look and where the cross is. */
export interface Settings
{
    music: number;
    sfx: number;
    touch: TouchMode;
    language: Language;
    difficulty: Difficulty;
    skin: SkinId;
    stats: boolean;
    vibrate: boolean;
    touchLook: TouchLook;
    dpad: DpadMode;
}

/** What the browser says about tracking: Global Privacy Control (`navigator.globalPrivacyControl`) and Do Not Track
 *  (`navigator.doNotTrack`; older browsers `window.doNotTrack`). */
export interface TrackingSignals
{
    gpc?: unknown;
    dnt?: unknown;
}

/**
 * Has the player asked not to be tracked (M17, ADR 0023)? Then the statistics start off for them (the Settings switch can
 * still turn them on). GPC is `true`; Do Not Track is '1' (old Firefox: 'yes').
 */
export function trackingRefused ({ gpc, dnt }: TrackingSignals): boolean
{
    return gpc === true || dnt === '1' || dnt === 'yes';
}

/**
 * The language for a first visit, from the browser's preferred languages (`navigator.languages`, most wanted first): a
 * Slovak or Czech browser gets Slovak, every other one English.
 */
export function languageFor (preferred: readonly string[]): Language
{
    const first = (preferred[0] ?? '').toLowerCase().split('-')[0];
    return first === 'sk' || first === 'cs' ? 'sk' : 'en';
}

/**
 * The settings stored under `key`; anything missing, garbled or out of range falls back to `defaults` — the language
 * to `languageFor(preferred)` (a first visit, or settings saved before M10).
 */
export function loadSettings (store: KeyValueStore | null, key: string, steps: number, defaults: Settings, preferred: readonly string[] = []): Settings
{
    let raw: unknown = null;
    try {
        raw = JSON.parse(store?.getItem(key) ?? 'null');
    } catch {
        raw = null;
    }
    const read = (v: unknown, fallback: number) =>
        typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= steps ? v : fallback;
    const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>;
    const touch = TOUCH_MODES.includes(r.touch as TouchMode) ? r.touch as TouchMode : defaults.touch;
    const language = LANGUAGES.includes(r.language as Language) ? r.language as Language : preferred.length ? languageFor(preferred) : defaults.language;
    const difficulty = DIFFICULTIES.includes(r.difficulty as Difficulty) ? r.difficulty as Difficulty : defaults.difficulty;
    const skin = isSkinId(r.skin) ? r.skin : defaults.skin;
    const stats = typeof r.stats === 'boolean' ? r.stats : defaults.stats;
    const vibrate = typeof r.vibrate === 'boolean' ? r.vibrate : defaults.vibrate;
    const touchLook = TOUCH_LOOKS.includes(r.touchLook as TouchLook) ? r.touchLook as TouchLook : defaults.touchLook;
    const dpad = DPAD_MODES.includes(r.dpad as DpadMode) ? r.dpad as DpadMode : defaults.dpad;
    return { music: read(r.music, defaults.music), sfx: read(r.sfx, defaults.sfx), touch, language, difficulty, skin, stats, vibrate, touchLook, dpad };
}

/** Stores the settings; a store that cannot be written changes nothing (they last for this visit only). */
export function saveSettings (store: KeyValueStore | null, key: string, settings: Settings): void
{
    try {
        store?.setItem(key, JSON.stringify(settings));
    } catch {
        // Full or blocked storage: not remembered this time.
    }
}

/** One step up or down, within 0..steps. */
export const stepVolume = (value: number, dir: number, steps: number): number => Math.min(Math.max(value + dir, 0), steps);

/** The next touch mode after `mode` going `dir` (round and round). */
export const stepTouchMode = (mode: TouchMode, dir: number): TouchMode =>
    TOUCH_MODES[(TOUCH_MODES.indexOf(mode) + dir + TOUCH_MODES.length) % TOUCH_MODES.length];

/** The other language after `language` (round and round, for the Settings arrows). */
export const stepLanguage = (language: Language, dir: number): Language =>
    LANGUAGES[(LANGUAGES.indexOf(language) + dir + LANGUAGES.length) % LANGUAGES.length];

/** The next difficulty after `difficulty` going `dir` (round and round, for the Settings arrows and Enter). */
/** The next (dir 1) or previous (-1) touch buttons' look, wrapping around (M19). */
export const stepTouchLook = (look: TouchLook, dir: number): TouchLook =>
    TOUCH_LOOKS[(TOUCH_LOOKS.indexOf(look) + dir + TOUCH_LOOKS.length) % TOUCH_LOOKS.length];

export const stepDifficulty = (difficulty: Difficulty, dir: number): Difficulty =>
    DIFFICULTIES[(DIFFICULTIES.indexOf(difficulty) + dir + DIFFICULTIES.length) % DIFFICULTIES.length];

/** The easier of two difficulties (the ending names the easiest one the run was played on). */
export const easierOf = (a: Difficulty, b: Difficulty): Difficulty => DIFFICULTIES[Math.min(DIFFICULTIES.indexOf(a), DIFFICULTIES.indexOf(b))];

/** Are the touch controls on: the setting, and for 'auto' whether this is a touch screen. */
export const touchControlsOn = (mode: TouchMode, touchScreen: boolean): boolean => mode === 'always' || (mode === 'auto' && touchScreen);

/** The factor a volume step gives (0..1). */
export const volumeFactor = (value: number, steps: number): number => value / steps;

/** Forgets the saved progress (unlocked levels, treasures found): each key is removed; the settings stay. */
export function clearProgress (store: KeyValueStore | null, keys: readonly string[]): void
{
    for (const key of keys) {
        try {
            if (store?.removeItem) store.removeItem(key);
            else store?.setItem(key, '');
        } catch {
            // Blocked storage: nothing was saved there anyway.
        }
    }
}

/** The settings in force (read once at the start, changed on the Settings screen); Music and Audio read them. */
export const playerSettings: Settings = { music: 10, sfx: 10, touch: 'auto', language: 'sk', difficulty: 'normal', skin: 'grey', stats: true, vibrate: true, touchLook: 'glass', dpad: 'float' };
