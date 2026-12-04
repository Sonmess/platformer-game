import { describe, expect, it } from 'vitest';
import { OwlBoss, type OwlBossPhase } from '../../src/core/owlBoss';
import { OWL_BOSS } from '../../src/config/constants';

const ARENA = { left: 0, right: 480, cruiseY: 60 };
const HOME = { x: 400, y: 60 };
const CAT = { x: 200, y: 220 };

/** Runs it in 16 ms steps until it enters `phase` (or fails after `maxMs`). */
function until (o: OwlBoss, phase: OwlBossPhase, cat = CAT, maxMs = 20000): number
{
    let t = 0;
    while (o.phase !== phase) {
        o.update(16, cat);
        t += 16;
        if (t > maxMs) throw new Error(`never got to ${phase} (in ${o.phase})`);
    }
    return t;
}

describe('the owl boss', () => {
    it('waits until the fight starts', () => {
        const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
        for (let i = 0; i < 100; i++) o.update(16, CAT);
        expect(o.phase).toBe('waiting');
        expect(o.fighting).toBe(false);
        o.start();
        expect(o.phase).toBe('circling');
        expect(o.fighting).toBe(true);
    });

    it('circles, hovers over the cat, marks its spot and dives at it; dodged, its talons stick in the ground', () => {
        const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
        o.start();
        until(o, 'aiming');
        until(o, 'locked');
        expect(o.x).toBeCloseTo(CAT.x, -1);                                      // came to hover over the cat
        expect(o.target).toEqual({ x: CAT.x, y: CAT.y });
        // The cat runs off: the spot stays where it was marked.
        until(o, 'diving', { x: 40, y: 220 });
        until(o, 'stuck', { x: 40, y: 220 });
        expect({ x: o.x, y: o.y }).toEqual(o.target);
        expect(o.harmful).toBe(false);
        expect(o.vulnerable).toBe(true);
        until(o, 'rising');
        until(o, 'circling');
        expect(o.y).toBe(ARENA.cruiseY);
    });

    it('is harmful while flying and diving, and the claw only hurts it while it is stuck', () => {
        const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
        o.start();
        expect(o.harmful).toBe(true);
        expect(o.hit()).toBe(false);
        until(o, 'diving');
        expect(o.harmful).toBe(true);
        expect(o.hit()).toBe(false);
        until(o, 'stuck');
        expect(o.hit()).toBe(true);
        expect(o.hp).toBe(OWL_BOSS.HP - 1);
        expect(o.phase).toBe('hurt');
        expect(o.hit()).toBe(false);                                             // no second hit while it flinches
    });

    it('circles for less time with each lost life, and dives twice in a row with its last one', () => {
        const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
        o.start();
        const circled: number[] = [];
        for (let hp = OWL_BOSS.HP; hp > 1; hp--) {
            circled.push(until(o, 'aiming'));
            until(o, 'stuck');
            o.hit();
            until(o, 'circling');
        }
        circled.push(until(o, 'aiming'));
        expect(circled[1]).toBeLessThan(circled[0]);
        expect(circled[2]).toBeLessThan(circled[1]);
        // Last life: the first dive rebounds straight into another aim, the second one sticks.
        until(o, 'diving');
        const after = until(o, 'rising') && o.phase;
        expect(after).toBe('rising');
        until(o, 'aiming');
        until(o, 'diving');
        until(o, 'stuck');
        expect(o.hit()).toBe(true);
        expect(o.phase).toBe('fleeing');
        until(o, 'defeated');
        expect(o.fighting).toBe(false);
    });

    it('starts over with full lives when reset (the cat died), but a won fight stays won', () => {
        const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
        o.start();
        until(o, 'stuck');
        o.hit();
        o.reset();
        expect(o).toMatchObject({ phase: 'waiting', hp: OWL_BOSS.HP, x: HOME.x, y: HOME.y });
        o.start();
        for (let hp = OWL_BOSS.HP; hp > 0; hp--) {
            until(o, 'stuck');
            o.hit();
        }
        until(o, 'defeated');
        o.reset();
        expect(o.phase).toBe('defeated');
    });

    it('never aims outside the arena', () => {
        const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
        o.start();
        until(o, 'locked', { x: -100, y: 220 });
        expect(o.target.x).toBe(ARENA.left + OWL_BOSS.MARGIN);
    });
});
