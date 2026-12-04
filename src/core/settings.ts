// The player's settings (M8; touch controls M9, language M10): music and sound volume, kept in the browser like the progress. Phaser-free; unit-tested
// in tests/unit/settings.test.ts.
import type { KeyValueStore } from './progress';

/** The touch controls (M9): shown on touch screens only, always (e.g. to try them with a mouse), or never. */
export type TouchMode = 'auto' | 'always' | 'never';
export const TOUCH_MODES: readonly TouchMode[] = ['auto', 'always', 'never'];

/** The game's languages (M10). */
export type Language = 'sk' | 'en';
export const LANGUAGES: readonly Language[] = ['sk', 'en'];

/** Volumes in steps (0 = silent … `steps` = full, the game's own mix), the touch controls and the language. */
export interface Settings
{
    music: number;
    sfx: number;
    touch: TouchMode;
    language: Language;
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
    return { music: read(r.music, defaults.music), sfx: read(r.sfx, defaults.sfx), touch, language };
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
export const playerSettings: Settings = { music: 10, sfx: 10, touch: 'auto', language: 'sk' };
