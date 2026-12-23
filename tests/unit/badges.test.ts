import { describe, expect, it } from 'vitest';
import { BADGE_IDS, BadgeBook, badgesFor, fishIds, loadBadges, retroBadges, saveBadges, type BadgeSnapshot } from '../../src/core/badges';
import type { KeyValueStore } from '../../src/core/progress';
import { BADGES, LEVEL, LEVELS, LIVES, PLATFORM_LEVELS, SKINS, levelOf } from '../../src/config/constants';
import { TEXTS } from '../../src/config/texts';
import { LEVEL_MAPS } from '../../src/levels';

const KEY = 'b';
const memory = (init: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } => {
    const data = { ...init };
    return { data, getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};
const broken: KeyValueStore = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); }
};
const RULES = BADGES.RULES;
const snap = (over: Partial<BadgeSnapshot> = {}): BadgeSnapshot => ({ level: 'forest', difficulty: 'normal', fishFound: 1, fishTotal: 8, runPoints: 0, ...over });

describe('badges: what earns them', () => {
    it('I, J: feathers worth 100 and over 1000 points in one run (2026-12-20)', () => {
        expect([RULES.featherPoints, RULES.allFeatherPoints]).toEqual([100, 1001]);
        expect(badgesFor('coin:collect', {}, snap({ runPoints: 99 }), RULES)).toEqual([]);
        expect(badgesFor('coin:collect', {}, snap({ runPoints: 100 }), RULES)).toEqual(['feathers-100']);
        expect(badgesFor('coin:collect', {}, snap({ runPoints: 1000 }), RULES)).toEqual(['feathers-100']);
        expect(badgesFor('coin:collect', {}, snap({ runPoints: 1001 }), RULES)).toEqual(['feathers-100', 'feathers-1001']);
    });

    it('A: the bear\'s run finished without losing a life, no other level and not after a death', () => {
        expect(badgesFor('level:complete', { deaths: 0 }, snap({ level: 'bear' }), RULES)).toEqual(['bear-clean']);
        expect(badgesFor('level:complete', { deaths: 1 }, snap({ level: 'bear' }), RULES)).toEqual([]);
        expect(badgesFor('level:complete', { deaths: 0 }, snap({ level: 'forest' }), RULES)).toEqual([]);
        expect(badgesFor('level:complete', { deaths: 0 }, snap({ level: 'cave' }), RULES)).toEqual([]);     // was the cave until 2026-12-20
        expect(RULES.cleanLevels).toEqual({ [LEVELS[2].id]: 'bear-clean', [LEVELS[7].id]: 'sled-clean' });   // "L3", "L8" of the user's words (2026-12-20)
        expect(badgesFor('level:complete', { deaths: 0 }, snap({ level: 'sled' }), RULES)).toEqual(['sled-clean']);
        expect(badgesFor('level:complete', { deaths: 2 }, snap({ level: 'sled' }), RULES)).toEqual([]);
    });

    it('B–D: the finished game gives its difficulty and the easier ones', () => {
        expect(badgesFor('home:door-shut', {}, snap({ difficulty: 'easy' }), RULES)).toEqual(['home-easy']);
        expect(badgesFor('home:door-shut', {}, snap({ difficulty: 'normal' }), RULES)).toEqual(['home-easy', 'home-normal']);
        expect(badgesFor('home:door-shut', {}, snap({ difficulty: 'hard' }), RULES)).toEqual(['home-easy', 'home-normal', 'home-hard']);
        expect(badgesFor('home:door-shut', {}, snap({ difficulty: 'story' }), RULES)).toEqual([]);     // 2026-12-23
    });

    it('story (2026-12-23): no skill badges; the fish, the river splash and 100 points stay', () => {
        const story = (over: Partial<BadgeSnapshot> = {}) => snap({ difficulty: 'story', ...over });
        expect(badgesFor('level:complete', { deaths: 0 }, story({ level: 'bear' }), RULES)).toEqual([]);
        expect(badgesFor('level:complete', { deaths: 0 }, story({ level: 'sled' }), RULES)).toEqual([]);
        expect(badgesFor('lives:change', { lives: 9 }, story(), RULES)).toEqual([]);
        expect(badgesFor('coin:collect', {}, story({ runPoints: 1037 }), RULES)).toEqual(['feathers-100']);
        expect(badgesFor('treasure:collect', {}, story({ fishFound: 8 }), RULES)).toEqual(['first-fish', 'all-fish']);
        expect(badgesFor('player:die', {}, story({ level: 'river' }), RULES)).toEqual(['river-splash']);
        // The list holds every skill badge and nothing else: each other badge has its reward to collect.
        expect([...RULES.notOnStory].sort()).toEqual(['bear-clean', 'feathers-1001', 'home-easy', 'home-hard', 'home-normal', 'nine-lives', 'sled-clean']);
    });

    it('E, F: the first golden fish, and all of them once the last is found', () => {
        expect(badgesFor('treasure:collect', {}, snap({ fishFound: 1 }), RULES)).toEqual(['first-fish']);
        expect(badgesFor('treasure:collect', {}, snap({ fishFound: 8 }), RULES)).toEqual(['first-fish', 'all-fish']);
    });

    it('G: nine lives at once', () => {
        expect(badgesFor('lives:change', { lives: LIVES.MAX }, snap(), RULES)).toEqual(['nine-lives']);
        expect(badgesFor('lives:change', { lives: LIVES.MAX - 1 }, snap(), RULES)).toEqual([]);
    });

    it('H: a death on the river only', () => {
        expect(badgesFor('player:die', { cause: 'crash' }, snap({ level: 'river' }), RULES)).toEqual(['river-splash']);
        expect(badgesFor('player:die', { cause: 'pit' }, snap({ level: 'forest' }), RULES)).toEqual([]);
        expect(levelOf('river')).toBeGreaterThan(0);
    });
});

describe('badges: the book', () => {
    it('grants each badge once and lists them in the list order', () => {
        const book = new BadgeBook();
        expect(book.grant(['nine-lives', 'bear-clean'])).toEqual(['bear-clean', 'nine-lives']);
        expect(book.grant(['bear-clean', 'first-fish'])).toEqual(['first-fish']);
        expect(book.list).toEqual(['bear-clean', 'first-fish', 'nine-lives']);
        book.clear();
        expect(book.list).toEqual([]);
    });
});

describe('badges: saved in the browser', () => {
    it('round-trips, and nothing stored reads as null (a first visit)', () => {
        const store = memory();
        expect(loadBadges(store, KEY)).toBeNull();
        saveBadges(store, KEY, BADGES.VERSION, ['first-fish', 'home-easy']);
        expect(JSON.parse(store.data[KEY])).toEqual({ v: BADGES.VERSION, got: ['first-fish', 'home-easy'] });
        expect(loadBadges(store, KEY)).toEqual(['home-easy', 'first-fish']);
    });

    it('reads garbled data and unknown ids safely; a blocked store changes nothing', () => {
        expect(loadBadges(memory({ b: '{oops' }), KEY)).toEqual([]);
        expect(loadBadges(memory({ b: '{"got":"x"}' }), KEY)).toEqual([]);
        expect(loadBadges(memory({ b: '{"v":9,"got":["nine-lives","from-the-future"]}' }), KEY)).toEqual(['nine-lives']);
        expect(loadBadges(broken, KEY)).toEqual([]);
        expect(loadBadges(null, KEY)).toBeNull();
        expect(() => saveBadges(broken, KEY, 1, ['nine-lives'])).not.toThrow();
    });

    it('grants the fish badges from the fish found before badges existed', () => {
        expect(retroBadges(0, 8)).toEqual([]);
        expect(retroBadges(3, 8)).toEqual(['first-fish']);
        expect(retroBadges(8, 8)).toEqual(['first-fish', 'all-fish']);
    });
});

describe('badges: data', () => {
    it('the game hides eight golden fish, named as Game names them', () => {
        const ids = fishIds(PLATFORM_LEVELS.map(l => ({ key: l.map, map: LEVEL_MAPS[l.map] })), LEVEL.OBJECT_LAYER, LEVEL.TREASURE_TYPE);
        expect(ids).toHaveLength(8);
        expect(new Set(ids).size).toBe(8);
        expect(ids).toContain('level1:0');
    });

    it('every badge has a title and a text in both languages, every reward a known cat', () => {
        for (const lang of ['sk', 'en'] as const) {
            for (const id of BADGE_IDS) {
                expect(TEXTS[lang].badges.LIST[id].title.length).toBeGreaterThan(0);
                expect(TEXTS[lang].badges.LIST[id].text.length).toBeGreaterThan(0);
            }
        }
        for (const skin of Object.values(BADGES.REWARD)) expect(Object.keys(SKINS)).toContain(skin);
    });
});
