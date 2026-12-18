import { describe, expect, it } from 'vitest';
import { buttonAt, dpadKeys, isTouchDevice, keysForMode, landsOnDpad, touchKeys, type TouchKey, type TouchLayout } from '../../src/core/touch';
import { LEVELS, levelHasClaw, levelHasMeow, levelIsSled, levelOf } from '../../src/config/constants';

const L: TouchLayout = {
    dpad: { x: 50, y: 200, r: 38, hitR: 60, dead: 7 },
    buttons: { jump: { x: 436, y: 222, r: 24 }, meow: { x: 398, y: 182, r: 15 }, claw: { x: 380, y: 226, r: 15 }, pause: { x: 462, y: 44, r: 11 } },
    slop: 1.3
};

describe('the touch cross', () => {
    it('gives one direction straight out and two on the diagonals; nothing near the centre', () => {
        expect(dpadKeys(20, 0, 7)).toEqual(['right']);
        expect(dpadKeys(-20, 3, 7)).toEqual(['left']);          // a little off level is still just left
        expect(dpadKeys(0, -20, 7)).toEqual(['up']);
        expect(dpadKeys(0, 20, 7)).toEqual(['down']);
        expect(dpadKeys(15, -15, 7)).toEqual(['right', 'up']);
        expect(dpadKeys(-15, 15, 7)).toEqual(['left', 'down']);
        expect(dpadKeys(3, 3, 7)).toEqual([]);
    });

    it('a finger lands on it within its reach', () => {
        expect(landsOnDpad(L, 50 + 55, 200)).toBe(true);
        expect(landsOnDpad(L, 50 + 65, 200)).toBe(false);
    });
});

describe('the touch buttons', () => {
    it('react a little beyond their drawn circle, and the nearest wins', () => {
        expect(buttonAt(L, 436, 222)).toBe('jump');
        expect(buttonAt(L, 436 + 28, 222)).toBe('jump');       // within 24 × 1.3
        expect(buttonAt(L, 436 + 40, 222)).toBeNull();
        expect(buttonAt(L, 398, 182)).toBe('meow');
        expect(buttonAt(L, 380, 226)).toBe('claw');
        expect(buttonAt(L, 240, 135)).toBeNull();
    });
});

describe('all fingers together', () => {
    it('run with one thumb and jump with the other', () => {
        const keys = touchKeys(L, [{ x: 75, y: 200, onDpad: true }, { x: 436, y: 222, onDpad: false }]);
        expect([...keys].sort()).toEqual(['jump', 'right']);
    });

    it('a finger that landed on the cross keeps steering it when it slides off; one that did not never steers', () => {
        expect([...touchKeys(L, [{ x: 160, y: 200, onDpad: true }])]).toEqual(['right']);
        expect([...touchKeys(L, [{ x: 75, y: 200, onDpad: false }])]).toEqual([]);
    });

    it('no fingers, no keys', () => {
        expect(touchKeys(L, []).size).toBe(0);
    });
});

describe('a touch device', () => {
    it('has touch points or touch events', () => {
        expect(isTouchDevice({ maxTouchPoints: 5, touchEvents: false })).toBe(true);
        expect(isTouchDevice({ maxTouchPoints: 0, touchEvents: true })).toBe(true);
        expect(isTouchDevice({ maxTouchPoints: 0, touchEvents: false })).toBe(false);
    });
});

describe('keys by mode (M16: the sled)', () => {
    const all = new Set<TouchKey>(['left', 'right', 'up', 'down', 'jump', 'meow', 'claw', 'pause']);
    it('a platform level keeps every key; the boat and the bear\'s run drop what they cannot use; a scene none', () => {
        expect([...keysForMode(all, 'level')].sort()).toEqual([...all].sort());
        expect([...keysForMode(all, 'boat')].sort()).toEqual(['jump', 'left', 'meow', 'pause', 'right']);
        expect([...keysForMode(all, 'run')].sort()).toEqual(['jump', 'left', 'meow', 'pause', 'right']);   // the meow since 2026-12-18 (bats on roots)
        expect([...keysForMode(all, 'scene')]).toEqual([]);
    });
    it('on the sled there is no claw, ↓ ducks, and the cross\'s up jumps (nothing to climb)', () => {
        expect([...keysForMode(all, 'sled')].sort()).toEqual(['down', 'jump', 'left', 'meow', 'pause', 'right']);
        expect([...keysForMode(new Set<TouchKey>(['right', 'up']), 'sled')].sort()).toEqual(['jump', 'right']);
        expect([...keysForMode(new Set<TouchKey>(['up']), 'level')]).toEqual(['up']);     // elsewhere up climbs, never jumps
    });
    it('the sled ride is the only level without the claw among the platform levels', () => {
        const n = LEVELS.length;
        const sled = Array.from({ length: n }, (_, i) => i + 1).filter(levelIsSled);
        expect(sled).toEqual([levelOf('sled')]);
        expect(levelHasClaw(levelOf('sled'))).toBe(false);
        expect(levelHasClaw(levelOf('forest'))).toBe(true);
        expect(levelHasClaw(levelOf('river'))).toBe(false);
        expect(levelHasMeow(levelOf('sled'))).toBe(true);
    });
});
