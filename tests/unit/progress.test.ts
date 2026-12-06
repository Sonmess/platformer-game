import { describe, expect, it } from 'vitest';
import { loadFound, loadUnlocked, migrateUnlocked, remapUnlocked, saveFound, stepLevel, unlockLevel, type KeyValueStore } from '../../src/core/progress';
import { LEVEL_ORDER, LEVELS, PROGRESS, levelDef, levelOf, levelScene } from '../../src/config/constants';

const KEY = 'k';
const memory = (init: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } => {
    const data = { ...init };
    return { data, getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};
const broken: KeyValueStore = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); }
};

describe('saved progress', () => {
    it('starts at level 1 with nothing saved, a blocked store or no store at all', () => {
        expect(loadUnlocked(memory(), KEY, 2)).toBe(1);
        expect(loadUnlocked(broken, KEY, 2)).toBe(1);
        expect(loadUnlocked(null, KEY, 2)).toBe(1);
    });

    it('reads a garbled or out-of-range value safely', () => {
        expect(loadUnlocked(memory({ k: 'abc' }), KEY, 2)).toBe(1);
        expect(loadUnlocked(memory({ k: '0' }), KEY, 2)).toBe(1);
        expect(loadUnlocked(memory({ k: '99' }), KEY, 2)).toBe(2);
        expect(loadUnlocked(memory({ k: '2' }), KEY, 3)).toBe(2);
    });

    it('unlocking only ever moves forward, and never past the last level', () => {
        const store = memory();
        expect(unlockLevel(store, KEY, 2, 3)).toBe(2);
        expect(store.data.k).toBe('2');
        expect(unlockLevel(store, KEY, 1, 3)).toBe(2);           // replaying level 1 locks nothing
        expect(store.data.k).toBe('2');
        expect(unlockLevel(store, KEY, 9, 3)).toBe(3);           // past the last level: the last one
        expect(store.data.k).toBe('3');
    });

    it('a store that cannot be written changes nothing and does not throw', () => {
        expect(unlockLevel(broken, KEY, 2, 2)).toBe(2);
        expect(unlockLevel(null, KEY, 2, 2)).toBe(2);
        expect(loadUnlocked(broken, KEY, 2)).toBe(1);
    });

    it('the level choice stays within the unlocked levels', () => {
        expect(stepLevel(1, -1, 2)).toBe(1);
        expect(stepLevel(1, 1, 2)).toBe(2);
        expect(stepLevel(2, 1, 2)).toBe(2);
        expect(stepLevel(1, 1, 1)).toBe(1);                      // nothing unlocked yet
    });
});

describe('found treasures', () => {
    it('remembers each treasure once and reads a garbled or blocked store as none', () => {
        const store = memory();
        expect(loadFound(store, 't')).toEqual([]);
        expect(saveFound(store, 't', 'level2:0')).toEqual(['level2:0']);
        expect(saveFound(store, 't', 'level2:0')).toEqual(['level2:0']);       // once
        expect(saveFound(store, 't', 'level3:0')).toEqual(['level2:0', 'level3:0']);
        expect(loadFound(memory({ t: 'not json' }), 't')).toEqual([]);
        expect(loadFound(memory({ t: '{"a":1}' }), 't')).toEqual([]);
        expect(loadFound(memory({ t: '["x", 3, null]' }), 't')).toEqual(['x']);
        expect(loadFound(broken, 't')).toEqual([]);
        expect(saveFound(broken, 't', 'x')).toEqual(['x']);                    // not stored, no error
        expect(saveFound(null, 't', 'x')).toEqual(['x']);
    });
});

describe('a level put in between (M13)', () => {
    const INSERTED = [{ version: 2, at: 3 }];

    it('moves a saved level on when it reaches the new one, else keeps it', () => {
        expect([1, 2, 3, 4, 5].map(n => remapUnlocked(n, INSERTED))).toEqual([1, 2, 4, 5, 6]);
        expect(remapUnlocked(3, [{ at: 3 }, { at: 6 }])).toBe(4);        // two insertions, in the order they were added
        expect(remapUnlocked(5, [{ at: 3 }, { at: 6 }])).toBe(7);
    });

    it('migrates an old save once and writes the version', () => {
        const store = memory({ [KEY]: '3' });
        expect(migrateUnlocked(store, KEY, 'order', INSERTED)).toBe(2);
        expect(store.data).toEqual({ [KEY]: '4', order: '2' });
        migrateUnlocked(store, KEY, 'order', INSERTED);                  // a second visit: nothing moves again
        expect(store.data[KEY]).toBe('4');
    });

    it('a new player only gets the version; a save of today stays put; blocked or no storage changes nothing', () => {
        const fresh = memory();
        migrateUnlocked(fresh, KEY, 'order', INSERTED);
        expect(fresh.data).toEqual({ order: '2' });
        const today = memory({ [KEY]: '4', order: '2' });
        migrateUnlocked(today, KEY, 'order', INSERTED);
        expect(today.data).toEqual({ [KEY]: '4', order: '2' });
        expect(migrateUnlocked(broken, KEY, 'order', INSERTED)).toBe(1);
        expect(migrateUnlocked(null, KEY, 'order', INSERTED)).toBe(1);
    });

    it('the level list says where the bear came in, and clearing the progress keeps the version', () => {
        expect(PROGRESS.INSERTED).toContainEqual({ version: 2, at: levelOf('bear') });
        expect(PROGRESS.ORDER_KEY).not.toBe(PROGRESS.STORAGE_KEY);
    });
});

describe('level ids (M13)', () => {
    it('LEVELS lists the levels in LEVEL_ORDER, each id once', () => {
        expect(LEVELS.map(l => l.id)).toEqual([...LEVEL_ORDER]);
        expect(new Set(LEVEL_ORDER).size).toBe(LEVEL_ORDER.length);
    });

    it('the bear run is level 3 in the Chase scene; the levels after it moved on', () => {
        expect(levelOf('bear')).toBe(3);
        expect(levelDef(levelOf('bear')).kind).toBe('chase');
        expect(levelScene(levelOf('bear'))).toBe('Chase');
        expect(levelScene(levelOf('river'))).toBe('River');
        expect([levelOf('dusk'), levelOf('river'), levelOf('dawn')]).toEqual([4, 5, 6]);
    });
});
