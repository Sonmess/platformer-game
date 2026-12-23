import { describe, expect, it } from 'vitest';
import { clearProgress, easierOf, endlessLives, storyLink, trackingRefused, languageFor, onDifficulty, tuningOf, loadSettings, saveSettings, stepDifficulty, stepLanguage, stepTouchLook, stepTouchMode, stepVolume, touchControlsOn, volumeFactor } from '../../src/core/settings';
import { TEXTS } from '../../src/config/texts';
import type { KeyValueStore } from '../../src/core/progress';
import { SETTINGS } from '../../src/config/constants';

const KEY = 'settings', DEFAULTS = { music: 10, sfx: 10, touch: 'auto' as const, language: 'sk' as const, difficulty: 'normal' as const, skin: 'grey' as const, stats: true, vibrate: true, touchLook: 'glass' as const, dpad: 'float' as const };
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
        saveSettings(store, KEY, { music: 4, sfx: 0, touch: 'never', language: 'en', difficulty: 'hard', skin: 'siamese', stats: false, vibrate: false, touchLook: 'outline', dpad: 'float' });
        expect(loadSettings(store, KEY, 10, DEFAULTS)).toEqual({ music: 4, sfx: 0, touch: 'never', language: 'en', difficulty: 'hard', skin: 'siamese', stats: false, vibrate: false, touchLook: 'outline', dpad: 'float' });
        store.data[KEY] = JSON.stringify({ music: 12, sfx: 2.5 });
        expect(loadSettings(store, KEY, 10, DEFAULTS)).toEqual(DEFAULTS);
        store.data[KEY] = JSON.stringify({ music: 3, touch: 'sometimes' });
        expect(loadSettings(store, KEY, 10, DEFAULTS)).toEqual({ music: 3, sfx: 10, touch: 'auto', language: 'sk', difficulty: 'normal', skin: 'grey', stats: true, vibrate: true, touchLook: 'glass' as const, dpad: 'float' as const });
        store.data[KEY] = JSON.stringify({ difficulty: 'nightmare' });
        expect(loadSettings(store, KEY, 10, DEFAULTS).difficulty).toBe('normal');       // also settings saved before the difficulty
        store.data[KEY] = JSON.stringify({ skin: 'calico' });
        expect(loadSettings(store, KEY, 10, DEFAULTS).skin).toBe('grey');               // an unknown cat (M18)
    });

    it('the statistics (M17): on by default, a saved choice wins, anything but true / false falls back to the default', () => {
        const store = fakeStore();
        expect(loadSettings(store, KEY, 10, DEFAULTS).stats).toBe(true);                // also settings saved before M17
        expect(loadSettings(store, KEY, 10, { ...DEFAULTS, stats: false }).stats).toBe(false);   // a browser asking not to be tracked
        store.data[KEY] = JSON.stringify({ stats: false });
        expect(loadSettings(store, KEY, 10, DEFAULTS).stats).toBe(false);
        store.data[KEY] = JSON.stringify({ stats: true });
        expect(loadSettings(store, KEY, 10, { ...DEFAULTS, stats: false }).stats).toBe(true);    // switched on in Settings
        store.data[KEY] = JSON.stringify({ stats: 'no' });
        expect(loadSettings(store, KEY, 10, DEFAULTS).stats).toBe(true);
    });

    it('the vibration (M19): on by default (also settings saved before it), a saved choice wins, garbage falls back', () => {
        const store = fakeStore();
        expect(loadSettings(store, KEY, 10, DEFAULTS).vibrate).toBe(true);
        store.data[KEY] = JSON.stringify({ vibrate: false });
        expect(loadSettings(store, KEY, 10, DEFAULTS).vibrate).toBe(false);
        store.data[KEY] = JSON.stringify({ vibrate: 1 });
        expect(loadSettings(store, KEY, 10, DEFAULTS).vibrate).toBe(true);
    });

    it('the buttons\' look (M19): sklo by default, a saved one wins, an unknown one falls back; it steps round', () => {
        const store = fakeStore();
        expect(loadSettings(store, KEY, 10, DEFAULTS).touchLook).toBe('glass');
        store.data[KEY] = JSON.stringify({ touchLook: 'panel' });
        expect(loadSettings(store, KEY, 10, DEFAULTS).touchLook).toBe('panel');
        store.data[KEY] = JSON.stringify({ touchLook: 'neon' });
        expect(loadSettings(store, KEY, 10, DEFAULTS).touchLook).toBe('glass');
        expect(stepTouchLook('glass', 1)).toBe('panel');
        expect(stepTouchLook('outline', 1)).toBe('glass');
        expect(stepTouchLook('glass', -1)).toBe('outline');
    });

    it('the cross (M19 step 5b): floating by default (2026-12-22), fixed kept, anything else floating', () => {
        const store = fakeStore();
        expect(SETTINGS.DEFAULTS.dpad).toBe('float');
        expect(loadSettings(store, KEY, 10, DEFAULTS).dpad).toBe('float');
        store.data[KEY] = JSON.stringify({ dpad: 'fixed' });
        expect(loadSettings(store, KEY, 10, DEFAULTS).dpad).toBe('fixed');
        store.data[KEY] = JSON.stringify({ dpad: 'joystick' });
        expect(loadSettings(store, KEY, 10, DEFAULTS).dpad).toBe('float');
    });

    it('a browser asks not to be tracked by Global Privacy Control (true) or Do Not Track ("1", old Firefox "yes")', () => {
        expect(trackingRefused({})).toBe(false);
        expect(trackingRefused({ gpc: true })).toBe(true);
        expect(trackingRefused({ gpc: false, dnt: '0' })).toBe(false);
        expect(trackingRefused({ dnt: '1' })).toBe(true);
        expect(trackingRefused({ dnt: 'yes' })).toBe(true);
        expect(trackingRefused({ dnt: 'unspecified' })).toBe(false);
        expect(trackingRefused({ dnt: null })).toBe(false);
    });

    it('a store that cannot be written changes nothing and throws nothing', () => {
        const broken: KeyValueStore = { getItem: () => null, setItem: () => { throw new Error('full'); } };
        expect(() => saveSettings(broken, KEY, { music: 1, sfx: 1, touch: 'auto', language: 'sk', difficulty: 'easy', skin: 'grey', stats: true, vibrate: true, touchLook: 'glass' as const, dpad: 'fixed' as const })).not.toThrow();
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

    it('a first visit takes the language from the browser: Slovak or Czech → Slovak, anything else → English', () => {
        expect(languageFor(['sk-SK', 'en'])).toBe('sk');
        expect(languageFor(['cs'])).toBe('sk');
        expect(languageFor(['en-US', 'sk'])).toBe('en');          // the first (most wanted) one decides
        expect(languageFor(['de-DE'])).toBe('en');
        expect(languageFor([])).toBe('en');
        expect(loadSettings(fakeStore(), KEY, 10, DEFAULTS, ['de-AT']).language).toBe('en');
        expect(loadSettings(fakeStore(), KEY, 10, DEFAULTS, ['sk']).language).toBe('sk');
        // Saved settings win over the browser; settings saved before M10 (no language) follow the browser.
        expect(loadSettings(fakeStore({ [KEY]: '{"language":"sk"}' }), KEY, 10, DEFAULTS, ['en-GB']).language).toBe('sk');
        expect(loadSettings(fakeStore({ [KEY]: '{"music":3}' }), KEY, 10, DEFAULTS, ['en-GB']).language).toBe('en');
        expect(loadSettings(fakeStore({ [KEY]: '{"language":"fr"}' }), KEY, 10, DEFAULTS, ['cs-CZ']).language).toBe('sk');
    });

    it('the difficulty steps round story → easy → normal → hard; easierOf picks the easier one', () => {
        expect(stepDifficulty('easy', 1)).toBe('normal');
        expect(stepDifficulty('hard', 1)).toBe('story');
        expect(stepDifficulty('story', 1)).toBe('easy');
        expect(stepDifficulty('easy', -1)).toBe('story');
        expect(stepDifficulty('story', -1)).toBe('hard');
        expect(easierOf('story', 'easy')).toBe('story');
        expect(easierOf('hard', 'normal')).toBe('normal');
        expect(easierOf('easy', 'hard')).toBe('easy');
        expect(easierOf('hard', 'hard')).toBe('hard');
    });

    it('the language steps round sk → en → sk', () => {
        expect(stepLanguage('sk', 1)).toBe('en');
        expect(stepLanguage('en', 1)).toBe('sk');
        expect(stepLanguage('sk', -1)).toBe('en');
    });

    it('both languages have every text (the same keys, rows and credits; no empty text)', () => {
        const shape = (v: unknown): unknown => typeof v === 'string' ? (v.length > 0 ? 'text' : 'EMPTY')
            : typeof v === 'function' ? 'fn' : Array.isArray(v) ? v.map(shape)
            : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'y' || k === 'icon' ? x : shape(x)])) : v;
        expect(shape(TEXTS.en)).toEqual(shape(TEXTS.sk));
        expect(TEXTS.en.title.touchMode('always')).not.toBe(TEXTS.sk.title.touchMode('always'));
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

describe('map objects by difficulty (2026-12-20)', () => {
    it('an object with no difficulty listed is there on every one; with a list, only on those', () => {
        for (const d of ['easy', 'normal', 'hard'] as const) {
            expect(onDifficulty(undefined, d)).toBe(true);
            expect(onDifficulty('', d)).toBe(true);
            expect(onDifficulty(true, d)).toBe(true);                            // not a list: ignored
        }
        expect(onDifficulty('easy,normal', 'easy')).toBe(true);
        expect(onDifficulty('easy, normal', 'normal')).toBe(true);
        expect(onDifficulty('easy,normal', 'hard')).toBe(false);
        expect(onDifficulty('hard', 'easy')).toBe(false);
    });

    it('story (2026-12-23) has what easy has, and what is listed for story itself', () => {
        expect(onDifficulty(undefined, 'story')).toBe(true);
        expect(onDifficulty('easy', 'story')).toBe(true);
        expect(onDifficulty('story', 'story')).toBe(true);
        expect(onDifficulty('normal,hard', 'story')).toBe(false);
        expect(onDifficulty('story', 'easy')).toBe(false);
    });

    it('story is tuned as easy and has endless lives; the others keep their own tuning', () => {
        expect(tuningOf('story')).toBe('easy');
        for (const d of ['easy', 'normal', 'hard'] as const) {
            expect(tuningOf(d)).toBe(d);
            expect(endlessLives(d)).toBe(false);
        }
        expect(endlessLives('story')).toBe(true);
    });

    it('the ?story link: found with any value or none, taken out, the other parameters kept as they were', () => {
        expect(storyLink('?story', 'story')).toEqual({ story: true, search: '' });
        expect(storyLink('?story=1', 'story')).toEqual({ story: true, search: '' });
        expect(storyLink('?play&story', 'story')).toEqual({ story: true, search: '?play' });
        expect(storyLink('?play=dusk&story&at=C', 'story')).toEqual({ story: true, search: '?play=dusk&at=C' });
        expect(storyLink('?play', 'story')).toEqual({ story: false, search: '?play' });
        expect(storyLink('', 'story')).toEqual({ story: false, search: '' });
        expect(storyLink('?stories&history=story', 'story')).toEqual({ story: false, search: '?stories&history=story' });
    });
});
