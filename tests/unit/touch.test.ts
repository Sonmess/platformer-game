import { describe, expect, it } from 'vitest';
import { buttonAt, buzzButtons, dpadKeys, floatLanding, followAnchor, isTouchDevice, keysForMode, landsInFloat, landsOnDpad, newlyPressed, touchKeys, type TouchKey, type TouchLayout } from '../../src/core/touch';
import { LEVELS, levelHasClaw, levelHasMeow, levelIsSled, levelOf } from '../../src/config/constants';

const L: TouchLayout = {
    dpad: { x: 50, y: 200, r: 38, hitR: 60, dead: 7 },
    buttons: { jump: { x: 436, y: 222, r: 24 }, meow: { x: 398, y: 182, r: 15 }, claw: { x: 380, y: 226, r: 15 }, pause: { x: 462, y: 44, r: 11 } },
    slop: 1.3,
    float: { maxX: 200, minY: 70, follow: 30, dead: 9, sideHalf: 30, reuse: 40 }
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

describe('the floating cross (M19 step 5b)', () => {
    it('a finger takes it in the zone on the left below the HUD, not on a button', () => {
        expect(landsInFloat(L, 120, 150)).toBe(true);
        expect(landsInFloat(L, 10, 260)).toBe(true);
        expect(landsInFloat(L, 220, 150)).toBe(false);          // right of the zone
        expect(landsInFloat(L, 120, 40)).toBe(false);           // up in the HUD
        expect(landsInFloat({ ...L, float: { ...L.float, maxX: 480 } }, 436, 222)).toBe(false);    // on the jump
    });

    it('steers by the slide from where the finger landed', () => {
        const at = { x: 120, y: 150 };
        expect([...touchKeys(L, [{ x: 120, y: 150, onDpad: true, anchor: at }])]).toEqual([]);         // landed: no move yet
        expect([...touchKeys(L, [{ x: 112, y: 150, onDpad: true, anchor: at }])]).toEqual([]);         // within the dead centre
        expect([...touchKeys(L, [{ x: 100, y: 150, onDpad: true, anchor: at }])]).toEqual(['left']);
        expect([...touchKeys(L, [{ x: 140, y: 140, onDpad: true, anchor: at }])]).toEqual(['right']);  // 27° up: still only right
        expect([...touchKeys(L, [{ x: 140, y: 130, onDpad: true, anchor: at }])].sort()).toEqual(['right', 'up']);
        expect([...touchKeys(L, [{ x: 122, y: 175, onDpad: true, anchor: at }])]).toEqual(['down']);
    });

    it('only sideways within the wider angle; the fixed cross keeps 22.5°', () => {
        const d = 20, deg = (a: number) => [d * Math.cos(a * Math.PI / 180), d * Math.sin(a * Math.PI / 180)] as const;
        expect(dpadKeys(...deg(27), 7)).toEqual(['right', 'down']);
        expect(dpadKeys(...deg(27), 7, 30)).toEqual(['right']);
        expect(dpadKeys(...deg(35), 7, 30)).toEqual(['right', 'down']);
        expect(dpadKeys(...deg(70), 7, 30)).toEqual(['down']);
    });

    it('a thumb put back near where the cross rests takes it as it is: landing on its right side runs right at once', () => {
        const rest = { x: 120, y: 150 };
        const at = floatLanding(L, rest, 140, 152)!;
        expect(at).toBe(rest);
        expect([...touchKeys(L, [{ x: 140, y: 152, onDpad: true, anchor: at }])]).toEqual(['right']);
        expect(floatLanding(L, rest, 30, 230)).toEqual({ x: 30, y: 230 });     // farther, in the zone: the cross moves there
        expect(floatLanding(L, rest, 300, 150)).toBeNull();                     // right of the zone, away from it: nothing
        expect(floatLanding(L, { x: 190, y: 150 }, 215, 150)).toEqual({ x: 190, y: 150 });   // near it, even a little past the zone
    });

    it('its centre follows a finger that slides far, so turning back is a short slide', () => {
        const at = { x: 120, y: 150 };
        expect(followAnchor(at, 140, 150, 30)).toBe(at);                       // within reach: stays
        const moved = followAnchor(at, 200, 150, 30);
        expect(moved).toEqual({ x: 170, y: 150 });                               // 30 behind the finger
        expect([...touchKeys(L, [{ x: 160, y: 150, onDpad: true, anchor: moved }])]).toEqual(['left']);   // 10 back: left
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

describe('the buzz (M19)', () => {
    const set = (...k: TouchKey[]) => new Set<TouchKey>(k);
    it('comes from the buttons, never the cross; only from those the mode uses', () => {
        expect([...buzzButtons(set('left', 'up', 'jump', 'meow'), 'level')].sort()).toEqual(['jump', 'meow']);
        expect([...buzzButtons(set('claw', 'jump'), 'boat')]).toEqual(['jump']);           // no claws on the boat
        expect([...buzzButtons(set('up'), 'sled')]).toEqual([]);                            // the sled's cross-up jumps, but is the cross
        expect([...buzzButtons(set('pause'), 'run')]).toEqual(['pause']);
        expect([...buzzButtons(set('jump'), 'scene')]).toEqual([]);
    });

    it('once when a button is pressed, not while it is held, again for another one', () => {
        expect(newlyPressed(set(), set('jump'))).toBe(true);
        expect(newlyPressed(set('jump'), set('jump'))).toBe(false);
        expect(newlyPressed(set('jump'), set('jump', 'meow'))).toBe(true);
        expect(newlyPressed(set('jump', 'meow'), set('meow'))).toBe(false);
        expect(newlyPressed(set(), set())).toBe(false);
    });
});
