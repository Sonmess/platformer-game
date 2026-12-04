import { describe, expect, it } from 'vitest';
import { clearProgress, loadSettings, saveSettings, stepTouchMode, stepVolume, touchControlsOn, volumeFactor } from '../../src/core/settings';
import type { KeyValueStore } from '../../src/core/progress';

const KEY = 'settings', DEFAULTS = { music: 10, sfx: 10, touch: 'auto' as const };
function fakeStore (init: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> }
{
    const data = { ...init };
    return { data, getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: k => { delete data[k]; } };
}

describe('settings', () => {
    it('start at the defaults when nothing is saved, the store is blocked or the value is garbled', () => {
        expect(loadSettings(fakeStore(), KEY, 10, DEFAULTS)).toEqual(DEFAULTS);
        expect(loadSettings(null, KEY, 10, DEFAULTS)).toEqual(DEFAULTS);
        expect(loadSettings(fakeStore({ [KEY]: '{oops' }), KEY, 10, DEFAULTS)).toEqual(DEFAULTS);
        expect(loadSettings(fakeStore({ [KEY]: '"7"' }), KEY, 10, DEFAULTS)).toEqual(DEFAULTS);
    });

    it('are saved and read back; values out of range or not whole steps fall back one by one', () => {
        const store = fakeStore();
        saveSettings(store, KEY, { music: 4, sfx: 0, touch: 'never' });
        expect(loadSettings(store, KEY, 10, DEFAULTS)).toEqual({ music: 4, sfx: 0, touch: 'never' });
        store.data[KEY] = JSON.stringify({ music: 12, sfx: 2.5 });
        expect(loadSettings(store, KEY, 10, DEFAULTS)).toEqual(DEFAULTS);
        store.data[KEY] = JSON.stringify({ music: 3, touch: 'sometimes' });
        expect(loadSettings(store, KEY, 10, DEFAULTS)).toEqual({ music: 3, sfx: 10, touch: 'auto' });
    });

    it('a store that cannot be written changes nothing and throws nothing', () => {
        const broken: KeyValueStore = { getItem: () => null, setItem: () => { throw new Error('full'); } };
        expect(() => saveSettings(broken, KEY, { music: 1, sfx: 1, touch: 'auto' })).not.toThrow();
    });

    it('volume steps stay within 0..steps; the factor is the share of full', () => {
        expect(stepVolume(10, 1, 10)).toBe(10);
        expect(stepVolume(0, -1, 10)).toBe(0);
        expect(stepVolume(5, -1, 10)).toBe(4);
        expect(volumeFactor(7, 10)).toBeCloseTo(0.7);
        expect(volumeFactor(0, 10)).toBe(0);
    });

    it('the touch mode steps round auto → always → never; the controls are on as it says (auto: on touch screens)', () => {
        expect(stepTouchMode('auto', 1)).toBe('always');
        expect(stepTouchMode('never', 1)).toBe('auto');
        expect(stepTouchMode('auto', -1)).toBe('never');
        expect(touchControlsOn('auto', true)).toBe(true);
        expect(touchControlsOn('auto', false)).toBe(false);
        expect(touchControlsOn('always', false)).toBe(true);
        expect(touchControlsOn('never', true)).toBe(false);
    });

    it('clearing progress removes the given keys and keeps everything else (the settings)', () => {
        const store = fakeStore({ level: '4', fish: '["a"]', [KEY]: '{"music":3,"sfx":5}' });
        clearProgress(store, ['level', 'fish']);
        expect(store.data).toEqual({ [KEY]: '{"music":3,"sfx":5}' });
        const noRemove: KeyValueStore = { getItem: () => null, setItem: (k, v) => { store.data[k] = v; } };
        clearProgress(noRemove, ['level']);
        expect(store.data.level).toBe('');
        expect(() => clearProgress(null, ['level'])).not.toThrow();
    });
});
