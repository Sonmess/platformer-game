// The player's settings (M8): music and sound volume, kept in the browser like the progress. Phaser-free; unit-tested
// in tests/unit/settings.test.ts.
import type { KeyValueStore } from './progress';

/** The touch controls (M9): shown on touch screens only, always (e.g. to try them with a mouse), or never. */
export type TouchMode = 'auto' | 'always' | 'never';
export const TOUCH_MODES: readonly TouchMode[] = ['auto', 'always', 'never'];

/** Volumes in steps (0 = silent … `steps` = full, the game's own mix), and the touch controls. */
export interface Settings
{
    music: number;
    sfx: number;
    touch: TouchMode;
}

/** The settings stored under `key`; anything missing, garbled or out of range falls back to `defaults`. */
export function loadSettings (store: KeyValueStore | null, key: string, steps: number, defaults: Settings): Settings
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
    return { music: read(r.music, defaults.music), sfx: read(r.sfx, defaults.sfx), touch };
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
export const playerSettings: Settings = { music: 10, sfx: 10, touch: 'auto' };
