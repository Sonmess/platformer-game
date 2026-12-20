import { describe, expect, it } from 'vitest';
import { OwlBoss, type BossCat, type OwlAttack, type OwlBossPhase } from '../../src/core/owlBoss';
import { FallingCone } from '../../src/core/cone';
import { OWL_BOSS } from '../../src/config/constants';

// The owl boss reworked 2026-12-20: swoops, throws and slams in a pattern by life, three claws a life.

const ARENA = { left: 0, right: 480, cruiseY: 54 };
const HOME = { x: 400, y: 54 };
const GROUND = 240;
const CAT: BossCat = { x: 200, vx: 0, ground: GROUND };
const ATTACK_START: Record<Exclude<OwlAttack, 'swoop-back'>, OwlBossPhase> = { swoop: 'departing', throw: 'throwing', slam: 'aiming' };

/** Runs it in 16 ms steps until it enters `phase` (or fails after `maxMs`). */
function until (o: OwlBoss, phase: OwlBossPhase, cat: BossCat = CAT, maxMs = 20000): number
{
    let t = 0;
    while (o.phase !== phase) {
        o.update(16, cat);
        o.takeDrops();
        t += 16;
        if (t > maxMs) throw new Error(`never got to ${phase} (in ${o.phase})`);
    }
    return t;
}

/** The next attack it starts (its first phase), stepping on from wherever it is. */
function nextAttack (o: OwlBoss, cat: BossCat = CAT): OwlAttack
{
    for (let t = 0; t < 20000; t += 16) {
        const entered = o.update(16, cat);
        o.takeDrops();
        if (entered === 'departing' || entered === 'throwing' || entered === 'aiming') return o.attack;
        if (entered === 'warning' && o.attack === 'swoop-back') return 'swoop-back';
        if (entered === 'stuck') o.hit();           // keep it from rising into the next attack before we look
    }
    throw new Error(`no attack (in ${o.phase})`);
}

/** Lands the slam it is on and claws it HITS times. */
function beatALife (o: OwlBoss): void
{
    until(o, 'stuck');
    for (let i = 0; i < OWL_BOSS.HITS; i++) o.hit();
}

function fresh (random: () => number = () => 0.5): OwlBoss
{
    const o = new OwlBoss(OWL_BOSS, ARENA, HOME, random);
    o.start(OWL_BOSS.PACE.normal);
    return o;
}

describe('the owl boss', () => {
    it('waits until the fight starts, then circles harmlessly', () => {
        const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
        for (let i = 0; i < 100; i++) o.update(16, CAT);
        expect(o.phase).toBe('waiting');
        expect(o.fighting).toBe(false);
        o.start(OWL_BOSS.PACE.normal);
        expect(o).toMatchObject({ phase: 'circling', fighting: true, harmful: false, vulnerable: false });
    });

    it('attacks in the pattern of the life it is on, round and round', () => {
        const o = fresh();
        const seen: OwlAttack[] = [];
        // Life 1: swoop, swoop, slam (the slam not used: its hits stay, the pattern goes round).
        for (let i = 0; i < 4; i++) {
            const a = nextAttack(o);
            seen.push(a);
            if (a === 'slam') { until(o, 'stuck'); o.hit(); until(o, 'circling'); }
        }
        expect(seen).toEqual(['swoop', 'swoop', 'slam', 'swoop']);
        expect(o.hits).toBe(1);
        until(o, 'circling');
        nextAttack(o);
        beatALife(o);                                   // its 2nd and 3rd hit → a life
        expect(o).toMatchObject({ hp: OWL_BOSS.HP - 1, hits: 0, phase: 'hurt' });
        // Life 2: throw, swoop, throw, slam.
        const life2: OwlAttack[] = [];
        for (let i = 0; i < 4; i++) life2.push(nextAttack(o));
        expect(life2).toEqual(OWL_BOSS.PATTERNS[1]);
        beatALife(o);
        // Life 3: swoop, throw, swoop, straight back from the other side, slam.
        const life3: OwlAttack[] = [];
        for (let i = 0; i < 5; i++) life3.push(nextAttack(o));
        expect(life3).toEqual(OWL_BOSS.PATTERNS[2]);
    });

    it('slam: hovers over the cat, marks the spot, dives; dodged, it is dazed in the ground and only then the claw hurts it', () => {
        const o = fresh();
        o.update(0, CAT);
        // Skip the two swoops of life 1.
        while (nextAttack(o) !== 'slam');
        expect(o.harmful).toBe(false);
        until(o, 'locked');
        expect(o.x).toBeCloseTo(CAT.x, -1);
        expect(o.target).toEqual({ x: CAT.x, y: GROUND - OWL_BOSS.FEET });
        expect(o.mark).toEqual({ x: CAT.x, y: GROUND });
        expect(o.hit()).toBeNull();
        until(o, 'diving', { ...CAT, x: 40 });                                  // the spot stays where it was marked
        expect(o.harmful).toBe(true);
        const dived = until(o, 'stuck', { ...CAT, x: 40 });
        expect(dived).toBeLessThanOrEqual(OWL_BOSS.DIVE_MS + 16);
        expect({ x: o.x, y: o.y }).toEqual(o.target);
        expect(o).toMatchObject({ harmful: false, vulnerable: true, mark: null });
        expect(o.hit()).toBe('hit');
        expect(o.hit()).toBe('hit');
        expect(o.hit()).toBe('life');
        expect(o.hit()).toBeNull();                                              // flinching: no more
        expect(o.hp).toBe(OWL_BOSS.HP - 1);
    });

    it('slam not used: it stays dazed STUCK_MS (by the difficulty), rises, and the hits stay', () => {
        for (const d of ['easy', 'normal', 'hard'] as const) {
            const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
            o.start(OWL_BOSS.PACE[d]);
            while (nextAttack(o) !== 'slam');
            until(o, 'stuck');
            o.hit();
            const stuck = until(o, 'rising');
            expect(stuck).toBeGreaterThanOrEqual(OWL_BOSS.PACE[d].STUCK_MS - 16);
            expect(stuck).toBeLessThanOrEqual(OWL_BOSS.PACE[d].STUCK_MS + 16);
            expect(o.hits).toBe(1);
        }
    });

    it('swoop: off the top of the screen, aims, locks the spot and swoops through it from one side to the other', () => {
        const o = fresh();
        expect(nextAttack(o)).toBe('swoop');
        expect(o.comingIn).toBe(true);
        until(o, 'warning');
        expect(o.y).toBeLessThan(0);                                             // out of sight above the arena
        const cat = { ...CAT, x: 300 };
        until(o, 'swoopLocked', cat);
        expect(o.target).toEqual({ x: 300, y: GROUND - OWL_BOSS.SWOOP.LOW_PX });
        expect(o.mark).toEqual({ x: 300, y: GROUND });
        expect(o.harmful).toBe(false);
        until(o, 'swooping', { ...CAT, x: 100 });                                // the spot stays
        expect(o.harmful).toBe(true);
        const dir = o.dir;
        let lowest = { x: 0, y: -Infinity };
        while (o.phase === 'swooping') {
            o.update(16, CAT);
            if (o.y > lowest.y) lowest = { x: o.x, y: o.y };
        }
        expect(lowest.x).toBeCloseTo(300, -1);
        expect(lowest.y).toBeCloseTo(GROUND - OWL_BOSS.SWOOP.LOW_PX, 0);
        expect(o.phase).toBe('returning');
        expect(Math.sign(o.x - 300)).toBe(dir);                                  // out on the far side
        until(o, 'circling');
        expect(o.y).toBeCloseTo(ARENA.cruiseY, 5);
    });

    it('swoop: 4 tiles off the mark, the owl passes well over the cat', () => {
        const S = OWL_BOSS.SWOOP, u = 64 / S.DX;
        const belly = S.LOW_PX + S.DY * u * u - OWL_BOSS.HEIGHT / 2;                     // over the ground there
        expect(belly).toBeGreaterThan(14 + 8);                                            // over the cat's head (PLAYER.HEIGHT), with room
    });

    it('swoop on the last life aims ahead of a running cat; earlier ones where it is', () => {
        const run = { x: 200, vx: 130, ground: GROUND };
        const o = fresh();
        nextAttack(o, run);
        until(o, 'swoopLocked', run);
        expect(o.target.x).toBe(200);
        const last = fresh();
        last.hp = 1;
        nextAttack(last, run);
        until(last, 'swoopLocked', run);
        const lead = (OWL_BOSS.SWOOP.LOCK_MS + OWL_BOSS.SWOOP.SWOOP_MS / 2) / 1000 * 130;
        expect(last.target.x).toBeCloseTo(200 + Math.min(lead, OWL_BOSS.SWOOP.MAX_LEAD_PX), 0);
    });

    it('swoop-back: straight from the swoop into another from the other side', () => {
        const o = fresh();
        o.hp = 1;
        expect(nextAttack(o)).toBe('swoop');
        expect(nextAttack(o)).toBe('throw');
        expect(nextAttack(o)).toBe('swoop');
        until(o, 'swooping');
        const dir = o.dir;
        until(o, 'warning');
        expect(o.attack).toBe('swoop-back');
        expect(o.dir).toBe(-dir);
    });

    it('throw: follows the cat high up, shows the cone, drops its cones over it one after another, then circles', () => {
        const o = fresh(() => 0.999);
        o.hp = 2;
        expect(nextAttack(o)).toBe('throw');
        expect(o.carrying).toBe(true);
        const drops: { t: number; x: number; y: number }[] = [];
        for (let t = 0; o.phase === 'throwing'; t += 16) {
            o.update(16, CAT);
            for (const d of o.takeDrops()) drops.push({ t, ...d });
            if (t > 10000) throw new Error('never finished throwing');
        }
        expect(drops).toHaveLength(OWL_BOSS.THROW.COUNT.MAX);
        expect(drops[0].t).toBeGreaterThanOrEqual(OWL_BOSS.THROW.FIRST_MS - 16);
        drops.forEach((d, i) => {
            // Over the cat — or it waited MAX_WAIT_MS for that and dropped it anyway (it starts far from the cat).
            const waited = d.t - (i ? drops[i - 1].t : 0) >= OWL_BOSS.THROW.MAX_WAIT_MS - 16;
            if (!waited) expect(Math.abs(d.x - CAT.x)).toBeLessThanOrEqual(OWL_BOSS.THROW.NEAR_PX);
            expect(d.y).toBeCloseTo(ARENA.cruiseY + OWL_BOSS.FEET, 0);
        });
        expect(drops.filter(d => Math.abs(d.x - CAT.x) <= OWL_BOSS.THROW.NEAR_PX).length).toBeGreaterThan(drops.length / 2);
        for (let i = 1; i < drops.length; i++) expect(drops[i].t - drops[i - 1].t).toBeGreaterThanOrEqual(OWL_BOSS.THROW.EVERY_MS - 16);
        expect(o.phase).toBe('circling');
        expect(o.harmful).toBe(false);
    });

    it('throw: a random 5–8 cones (at most 6 on easy, dropped slower there); dropped anyway if the cat stays out from under it', () => {
        const count = (r: number, d: 'easy' | 'normal' | 'hard') => {
            const o = new OwlBoss(OWL_BOSS, ARENA, HOME, () => r);
            o.start(OWL_BOSS.PACE[d]);
            o.hp = 2;
            nextAttack(o);
            return o.conesLeft;
        };
        const C = OWL_BOSS.THROW.COUNT;
        expect([0, 0.25, 0.5, 0.75, 0.999].map(r => count(r, 'normal'))).toEqual([5, 6, 7, 8, 8]);
        expect(count(0, 'normal')).toBe(C.MIN);
        expect(count(0.999, 'hard')).toBe(C.MAX);
        expect(count(0, 'easy')).toBe(C.MIN);
        expect(count(0.999, 'easy')).toBe(OWL_BOSS.PACE.easy.CONES_MAX);
        // On easy the drops come further apart.
        const gaps = (d: 'easy' | 'normal') => {
            const o = new OwlBoss(OWL_BOSS, ARENA, HOME, () => 0);
            o.start(OWL_BOSS.PACE[d]);
            o.hp = 2;
            nextAttack(o);
            const at: number[] = [];
            for (let t = 0; o.phase === 'throwing' && t < 10000; t += 16) { o.update(16, CAT); if (o.takeDrops().length) at.push(t); }
            return at[2] - at[1];
        };
        expect(gaps('easy')).toBeGreaterThan(gaps('normal'));
        const far = new OwlBoss(OWL_BOSS, ARENA, { x: 30, y: 54 });
        far.start(OWL_BOSS.PACE.normal);
        far.hp = 2;
        const away = { ...CAT, x: 470 };
        nextAttack(far, away);
        let dropped = 0;
        for (let t = 0; t < OWL_BOSS.THROW.MAX_WAIT_MS + 100; t += 16) { far.update(16, away); dropped += far.takeDrops().length; }
        expect(dropped).toBeGreaterThanOrEqual(1);
    });

    it('beaten: stays down for the finale, then flees; a won fight stays won', () => {
        const o = fresh();
        o.hp = 1;
        while (nextAttack(o) !== 'slam');
        beatALife(o);
        expect(o).toMatchObject({ phase: 'beaten', hp: 0, fighting: false, harmful: false });
        for (let i = 0; i < 100; i++) o.update(16, CAT);
        expect(o.phase).toBe('beaten');
        o.reset();
        expect(o.phase).toBe('beaten');
        o.flee();
        until(o, 'defeated');
        o.reset();
        expect(o.phase).toBe('defeated');
    });

    it('the cat dies: the life it is on starts over (hits 0, pattern from the start), the lives it lost stay lost', () => {
        const o = fresh();
        while (nextAttack(o) !== 'slam');
        beatALife(o);                                   // life 1 gone
        while (nextAttack(o) !== 'slam');
        until(o, 'stuck');
        o.hit();
        o.reset();
        expect(o).toMatchObject({ phase: 'waiting', hp: OWL_BOSS.HP - 1, hits: 0, x: HOME.x, y: HOME.y });
        o.start(OWL_BOSS.PACE.normal);
        expect(nextAttack(o)).toBe(OWL_BOSS.PATTERNS[1][0]);
    });

    it('circles for less time with each lost life, and longer on easy', () => {
        const pause = (life: number, d: 'easy' | 'normal' | 'hard') => {
            const o = new OwlBoss(OWL_BOSS, ARENA, HOME);
            o.start(OWL_BOSS.PACE[d]);
            o.hp = OWL_BOSS.HP - life;
            const t0 = until(o, ATTACK_START[OWL_BOSS.PATTERNS[life][0] as Exclude<OwlAttack, 'swoop-back'>]);
            return t0;
        };
        expect(pause(1, 'normal')).toBeLessThan(pause(0, 'normal'));
        expect(pause(2, 'normal')).toBeLessThan(pause(1, 'normal'));
        expect(pause(0, 'easy')).toBeGreaterThan(pause(0, 'normal'));
        expect(pause(0, 'hard')).toBeLessThan(pause(0, 'normal'));
    });

    it('never aims outside the arena', () => {
        const o = fresh();
        while (nextAttack(o, { ...CAT, x: -100 }) !== 'slam');
        until(o, 'locked', { ...CAT, x: -100 });
        expect(o.target.x).toBe(ARENA.left + OWL_BOSS.MARGIN);
    });
});

describe('a falling pine cone', () => {
    const C = OWL_BOSS.CONE;

    it('falls from the circling height to the floor in about 0.8 s, its shadow growing and darkening', () => {
        const c = new FallingCone(C, { x: 100, y: ARENA.cruiseY + OWL_BOSS.FEET }, GROUND);
        const first = c.shadow;
        let t = 0, last = first;
        while (!c.update(16)) {
            t += 16;
            expect(c.shadow.width).toBeGreaterThanOrEqual(last.width);
            last = c.shadow;
        }
        expect(t).toBeGreaterThan(650);
        expect(t).toBeLessThan(950);
        expect(first).toMatchObject({ width: C.SHADOW.MIN_W, alpha: C.SHADOW.MIN_ALPHA });
        expect(c.shadow.width).toBeCloseTo(C.SHADOW.MAX_W, 5);
        expect(c.y).toBe(GROUND - C.HEIGHT / 2);
    });

    it('tells how long until it lands (the test API: the bot runs from it)', () => {
        const c = new FallingCone(C, { x: 100, y: ARENA.cruiseY + OWL_BOSS.FEET }, GROUND);
        const total = c.landsInMs;
        let t = 0;
        while (!c.update(16)) {
            t += 16;
            if (t === 320) expect(c.landsInMs).toBeCloseTo(total - 320, -1);
        }
        expect(Math.abs(t + 16 - total)).toBeLessThan(32);
        expect(c.landsInMs).toBe(0);
    });

    it('hurts a cat in its way while falling (swept: never skips it), never after landing', () => {
        const cat = { x: 90, y: GROUND - 14, width: 18, height: 14 };
        const c = new FallingCone(C, { x: 100, y: 60 }, GROUND);
        let hit = false;
        while (!c.landed) { c.update(50); hit ||= c.hits(cat); }                    // big steps: still caught
        expect(hit).toBe(true);
        c.update(16);
        expect(c.hits(cat)).toBe(false);
        const aside = new FallingCone(C, { x: 140, y: 60 }, GROUND);
        let hitAside = false;
        while (!aside.landed) { aside.update(16); hitAside ||= aside.hits(cat); }
        expect(hitAside).toBe(false);
    });

    it('lands on the ground given (a ledge over the cat shelters it)', () => {
        const ledge = 192;
        const cat = { x: 90, y: GROUND - 14, width: 18, height: 14 };
        const c = new FallingCone(C, { x: 100, y: 60 }, ledge);
        let hit = false;
        while (!c.landed) { c.update(16); hit ||= c.hits(cat); }
        expect(c.y).toBe(ledge - C.HEIGHT / 2);
        expect(hit).toBe(false);
    });
});
