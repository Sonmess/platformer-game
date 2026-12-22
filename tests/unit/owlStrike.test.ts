import { describe, expect, it } from 'vitest';
import { OWL_STRIKE, PLAYER_FEEL, CLIMB, PLAYER } from '../../src/config/constants';
import { OwlStrike, aimPoint, edgeArrow, lineClear, strikeLook, strikes, swoopAt, type Point, type StrikeCat } from '../../src/core/owlStrike';

const GROUND = 400;         // the floor's top
const VIEW = { x: 0, y: 0, width: 480, height: 270 };
const W = PLAYER.WIDTH, H = PLAYER.HEIGHT;

/** A cat on the floor (or on a vine) moving at vx / vy; `then` changes its speed once the owl locks. */
interface Run { x: number; y: number; vx: number; vy: number; climbing: boolean }
const sight = (c: Run): StrikeCat => ({ x: c.x, y: c.y, bottom: c.y + H / 2, vx: c.vx, vy: c.vy, climbing: c.climbing });
const box = (c: Run) => ({ x: c.x - W / 2, y: c.y - H / 2, width: W, height: H });
const flat = () => GROUND;

/** Plays one attack at `fps`; returns whether the swoop hit the cat. `onLock` may change the cat's speed at the lock. */
function attack (cat: Run, fps: number, onLock?: (c: Run) => void, active = true): { hit: boolean; owl: OwlStrike; phases: string[] }
{
    const owl = new OwlStrike(OWL_STRIKE);
    const dt = 1000 / fps, phases: string[] = [];
    let hit = false;
    for (let ms = 0; ms < 12000; ms += dt) {
        const input = { active, aim: aimPoint(sight(cat), owl.leadS, OWL_STRIKE.MAX_LEAD_PX, flat), facing: (cat.vx < 0 ? -1 : 1) as 1 | -1, view: VIEW };
        const entered = owl.update(dt, input);
        if (entered) phases.push(entered);
        if (entered === 'locked') onLock?.(cat);
        if (owl.harmful && owl.sweptHits(box(cat))) { hit = true; owl.hitCat(); }
        if (entered === 'resting') break;
        cat.x += cat.vx * dt / 1000;
        cat.y += cat.vy * dt / 1000;
    }
    return { hit, owl, phases };
}
const runner = (vx: number = PLAYER_FEEL.runSpeed): Run => ({ x: 200, y: GROUND - H / 2, vx, vy: 0, climbing: false });
const climber = (vy: number = -CLIMB.SPEED): Run => ({ x: 300, y: 300, vx: 0, vy, climbing: true });

describe('the owl attacking from afar (M15 step 4)', () => {
    it('stays away until the cat is in the open, circles, then warns after the pause; leaving the open sends it away', () => {
        const owl = new OwlStrike(OWL_STRIKE);
        const input = (active: boolean) => ({ active, aim: { x: 100, y: 100 }, facing: 1 as const, view: VIEW });
        expect(owl.update(500, input(false))).toBeNull();
        expect(owl.phase).toBe('away');
        expect(owl.shown).toBe(false);
        expect(owl.update(16, input(true))).toBe('circling');
        expect(owl.shown).toBe(true);
        expect(owl.y).toBeLessThan(VIEW.y + VIEW.height / 2);           // high in the view
        owl.update(OWL_STRIKE.PAUSE_MS - 100, input(true));
        expect(owl.phase).toBe('circling');
        expect(owl.update(16, input(false))).toBe('away');
        owl.update(16, input(true));
        expect(owl.update(OWL_STRIKE.PAUSE_MS, input(true))).toBe('departing');
        expect(owl.marking).toBe(false);
        expect(owl.update(OWL_STRIKE.DEPART_MAX_MS, input(true))).toBe('warning');
        expect(owl.marking).toBe(true);
        expect(owl.harmful).toBe(false);
    });

    it('departing (2026-12-22, as the dawn boss): it flies up off the view to the swoop\'s start, then waits there aiming', () => {
        const owl = new OwlStrike(OWL_STRIKE);
        const input = { active: true, aim: { x: 240, y: 200 }, facing: 1 as const, view: VIEW };
        owl.update(16, input);
        owl.update(OWL_STRIKE.PAUSE_MS, input);
        expect(owl.phase).toBe('departing');
        const start = swoopAt(input.aim, 1, 0, OWL_STRIKE.SWOOP);
        expect(start.y).toBeLessThan(VIEW.y);                                   // off the top of the view
        const d0 = Math.hypot(owl.x - start.x, owl.y - start.y);
        owl.update(100, input);
        expect(Math.hypot(owl.x - start.x, owl.y - start.y)).toBeCloseTo(d0 - OWL_STRIKE.DEPART_SPEED * 0.1, 0);
        for (let i = 0; i < 200 && owl.phase === 'departing'; i++) owl.update(16, input);
        expect(owl.phase).toBe('warning');
        expect(owl.x).toBeCloseTo(start.x, 0);
        expect(owl.y).toBeCloseTo(start.y, 0);
        // The cat moves while it aims: it keeps to the new start (at DEPART_SPEED), the side stays.
        const moved = { ...input, aim: { x: 300, y: 200 }, facing: -1 as const };
        owl.update(500, moved);
        expect(owl.dir).toBe(1);
        expect(owl.x).toBeCloseTo(swoopAt(moved.aim, 1, 0, OWL_STRIKE.SWOOP).x, 0);
    });

    it('aims ahead of a running cat on the surface there, up a vine at a climbing one; never further than MAX_LEAD_PX', () => {
        const owl = new OwlStrike(OWL_STRIKE);
        expect(owl.leadS).toBeCloseTo((OWL_STRIKE.LOCK_MS + OWL_STRIKE.SWOOP_MS / 2) / 1000);
        const run = aimPoint(sight(runner()), owl.leadS, OWL_STRIKE.MAX_LEAD_PX, flat);
        expect(run.x).toBeCloseTo(200 + PLAYER_FEEL.runSpeed * owl.leadS);
        expect(run.y).toBe(GROUND - H / 2);
        // Jumping toward a lower floor: the spot is on the floor it will land on.
        const lower = aimPoint({ ...sight(runner()), y: 300, bottom: 307, vy: -200 }, owl.leadS, OWL_STRIKE.MAX_LEAD_PX, (_x, from) => from <= GROUND ? GROUND : 999);
        expect(lower.y).toBe(GROUND - H / 2);
        const up = aimPoint(sight(climber()), owl.leadS, OWL_STRIKE.MAX_LEAD_PX, flat);
        expect(up).toEqual({ x: 300, y: 300 - CLIMB.SPEED * owl.leadS });
        const far = aimPoint(sight(runner(1000)), owl.leadS, OWL_STRIKE.MAX_LEAD_PX, flat);
        expect(far.x).toBe(200 + OWL_STRIKE.MAX_LEAD_PX);
    });

    it('the swoop comes down from behind, is lowest at the target halfway and goes out ahead; its body hits a box it overlaps', () => {
        const t = { x: 500, y: 300 };
        expect(swoopAt(t, 1, 0, OWL_STRIKE.SWOOP)).toEqual({ x: 500 - OWL_STRIKE.SWOOP.DX, y: 300 - OWL_STRIKE.SWOOP.DY });
        expect(swoopAt(t, 1, 0.5, OWL_STRIKE.SWOOP)).toEqual(t);
        expect(swoopAt(t, -1, 1, OWL_STRIKE.SWOOP)).toEqual({ x: 500 - OWL_STRIKE.SWOOP.DX, y: 300 - OWL_STRIKE.SWOOP.DY });
        expect(strikes(t, OWL_STRIKE.HIT, { x: 495, y: 295, width: W, height: H })).toBe(true);
        expect(strikes(t, OWL_STRIKE.HIT, { x: 500, y: 330, width: W, height: H })).toBe(false);
    });

    for (const fps of [30, 60, 144]) {
        it(`at ${fps} FPS: a cat running on is hit; one that stops or turns back at the lock is not`, () => {
            const on = attack(runner(), fps);
            expect(on.phases).toEqual(['circling', 'departing', 'warning', 'locked', 'swooping', 'leaving', 'resting']);
            expect(on.hit).toBe(true);
            expect(attack(runner(), fps, c => { c.vx = 0; }).hit).toBe(false);
            expect(attack(runner(), fps, c => { c.vx = -c.vx; }).hit).toBe(false);
            expect(attack(runner(-PLAYER_FEEL.runSpeed), fps).hit).toBe(true);          // the other way too
        });
    }

    it('a cat standing still is hit unless it runs off at the lock; a climbing cat is aimed at up the vine', () => {
        expect(attack(runner(0), 60).hit).toBe(true);
        expect(attack(runner(0), 60, c => { c.vx = PLAYER_FEEL.runSpeed; }).hit).toBe(false);
        const up = attack(climber(), 60);
        expect(up.hit).toBe(true);
        expect(up.owl.target.y).toBeLessThan(300 - CLIMB.SPEED * 2);          // above where it started (it climbed on)
        expect(attack(climber(), 60, c => { c.vy = 0; }).hit).toBe(false);    // stops on the vine
        expect(attack(climber(), 60, c => { c.vy = CLIMB.SPEED; }).hit).toBe(false);    // climbs down
    });

    it('after a swoop it flies off and rests REST_MS, then circles again', () => {
        const { owl } = attack(runner(), 60, c => { c.vx = 0; });
        expect(owl.phase).toBe('resting');
        expect(owl.shown).toBe(false);
        const input = { active: true, aim: { x: 0, y: 0 }, facing: 1 as const, view: VIEW };
        owl.update(OWL_STRIKE.REST_MS - 50, input);
        expect(owl.phase).toBe('resting');
        expect(owl.update(60, input)).toBe('circling');
    });

    it('a meow while it warns or aims scares it off for SCARED_MS (longer than a rest); during the swoop it is too late', () => {
        const owl = new OwlStrike(OWL_STRIKE);
        const input = { active: true, aim: { x: 300, y: 300 }, facing: 1 as const, view: VIEW };
        expect(owl.scare()).toBe(false);                    // away
        owl.update(16, input);
        expect(owl.scare()).toBe(false);                    // circling
        owl.update(OWL_STRIKE.PAUSE_MS, input);
        expect(owl.phase).toBe('departing');
        owl.update(OWL_STRIKE.DEPART_MAX_MS, input);
        expect(owl.phase).toBe('warning');
        expect(owl.scare()).toBe(true);
        expect(owl.phase).toBe('leaving');
        expect(owl.marking).toBe(false);
        expect(owl.comingFrom).toEqual({ x: owl.x, y: owl.y });          // the arrow follows it away
        owl.update(OWL_STRIKE.LEAVE_MS, input);
        expect(owl.phase).toBe('resting');
        owl.update(OWL_STRIKE.REST_MS + 100, input);
        expect(owl.phase).toBe('resting');                  // still away
        expect(OWL_STRIKE.SCARED_MS).toBeGreaterThan(OWL_STRIKE.REST_MS + OWL_STRIKE.PAUSE_MS);
        owl.update(OWL_STRIKE.SCARED_MS, input);
        expect(owl.phase).toBe('circling');
        owl.update(OWL_STRIKE.PAUSE_MS, input);
        expect(owl.scare()).toBe(true);                     // departing: in time
        owl.update(OWL_STRIKE.LEAVE_MS, input);
        owl.update(OWL_STRIKE.SCARED_MS, input);
        expect(owl.phase).toBe('circling');
        for (const ms of [OWL_STRIKE.PAUSE_MS, OWL_STRIKE.DEPART_MAX_MS, OWL_STRIKE.WARN_MS]) owl.update(ms, input);
        expect(owl.phase).toBe('locked');
        expect(owl.scare()).toBe(true);                     // locked: still in time
        const late = new OwlStrike(OWL_STRIKE);
        for (const ms of [16, OWL_STRIKE.PAUSE_MS, OWL_STRIKE.DEPART_MAX_MS, OWL_STRIKE.WARN_MS, OWL_STRIKE.LOCK_MS]) late.update(ms, input);
        expect(late.phase).toBe('swooping');
        expect(late.scare()).toBe(false);
    });

    it('gives up when the cat leaves the open while it sets off or aims; once locked only a scene (busy) calls it off; reset() keeps it away RESPAWN_MS', () => {
        const owl = new OwlStrike(OWL_STRIKE);
        const input = (active: boolean, busy = false) => ({ active, busy, aim: { x: 300, y: 300 }, facing: 1 as const, view: VIEW });
        owl.update(16, input(true));
        owl.update(OWL_STRIKE.PAUSE_MS, input(true));
        expect(owl.update(16, input(false))).toBe('leaving');              // departing
        const locked = new OwlStrike(OWL_STRIKE);
        for (const ms of [16, OWL_STRIKE.PAUSE_MS, OWL_STRIKE.DEPART_MAX_MS, OWL_STRIKE.WARN_MS]) locked.update(ms, input(true));
        expect(locked.phase).toBe('locked');
        expect(locked.update(16, input(false))).toBeNull();                 // out of the open: it comes anyway
        expect(locked.update(16, input(false, true))).toBe('leaving');     // in a scene: called off
        owl.reset();
        expect(owl.phase).toBe('resting');
        owl.update(OWL_STRIKE.RESPAWN_MS - 50, input(true));
        expect(owl.phase).toBe('resting');
        expect(owl.update(60, input(true))).toBe('circling');
        expect(attack(runner(), 60, undefined, false).phases).toEqual([]);
    });

    it('lineClear(): terrain or a crown anywhere on the line blocks it', () => {
        const wall = (x: number, y: number) => x >= 100 && x < 116 && y >= 0 && y < 200;
        expect(lineClear({ x: 0, y: 50 }, { x: 90, y: 50 }, wall, [], 4)).toBe(true);
        expect(lineClear({ x: 0, y: 50 }, { x: 200, y: 50 }, wall, [], 4)).toBe(false);
        expect(lineClear({ x: 0, y: 300 }, { x: 200, y: 300 }, wall, [], 4)).toBe(true);
        expect(lineClear({ x: 0, y: 300 }, { x: 200, y: 300 }, wall, [{ x: 150, y: 290, width: 20, height: 20 }], 4)).toBe(false);
        expect(lineClear({ x: 0, y: 0 }, { x: 0, y: 0 }, () => false, [], 4)).toBe(true);
    });

    it('picks its side before it sets off: behind the cat, else the front; under cover from both it keeps circling (no attack to call off)', () => {
        const aim = { x: 500, y: 300 }, behind = { x: 500 + OWL_STRIKE.SWOOP.DX, y: 300 - OWL_STRIKE.SWOOP.DY };     // it faces left
        const owl = new OwlStrike(OWL_STRIKE);
        let free = (_a: Point) => false;
        const input = () => ({ active: true, aim, facing: -1 as const, view: VIEW, clear: (a: Point) => free(a) });
        owl.update(16, input());
        owl.update(OWL_STRIKE.PAUSE_MS * 3, input());
        expect(owl.phase).toBe('circling');                              // covered both ways: never sets off
        expect(owl.marking).toBe(false);
        free = a => a.x < aim.x;                                         // only the front is free
        expect(owl.update(16, input())).toBe('departing');
        expect(owl.dir).toBe(1);
        free = () => true;
        const back = new OwlStrike(OWL_STRIKE);
        back.update(16, input());
        back.update(OWL_STRIKE.PAUSE_MS, input());
        expect(back.dir).toBe(-1);                                       // behind it when both are free
        expect(swoopAt(aim, back.dir, 0, OWL_STRIKE.SWOOP)).toEqual(behind);
    });

    it('under cover at the lock (the cat ran under it while it aimed) it gives up, pulling away with the arrow on it', () => {
        const owl = new OwlStrike(OWL_STRIKE);
        const lines: [Point, Point][] = [];
        let free = true;
        const input = () => ({ active: true, aim: { x: 500, y: 300 }, facing: -1 as const, view: VIEW,
            clear: (a: Point, b: Point) => { lines.push([a, b]); return free; } });
        owl.update(16, input());
        owl.update(OWL_STRIKE.PAUSE_MS, input());
        expect(lines.length).toBe(1);                                    // its side, when it sets off
        owl.update(OWL_STRIKE.DEPART_MAX_MS, input());
        free = false;
        owl.update(OWL_STRIKE.WARN_MS - 100, input());
        expect(lines.length).toBe(1);                                    // not while it aims
        expect(owl.update(100, input())).toBe('leaving');
        expect(owl.gaveUp).toBe(true);
        expect(owl.marking).toBe(false);
        expect(lines.at(-1)).toEqual([{ x: 500 + OWL_STRIKE.SWOOP.DX, y: 300 - OWL_STRIKE.SWOOP.DY }, { x: 500, y: 300 }]);    // from behind (it faces left)
        expect(owl.comingFrom).toEqual({ x: owl.x, y: owl.y });
        const y0 = owl.y;
        owl.update(OWL_STRIKE.LEAVE_MS / 2, input());
        expect(owl.y).toBeLessThan(y0);                                  // up and away, not gone on the spot
        free = true;
        owl.update(OWL_STRIKE.LEAVE_MS, input());
        owl.update(OWL_STRIKE.REST_MS, input());                         // a plain rest, not a scared one
        expect(owl.phase).toBe('circling');
        owl.update(OWL_STRIKE.PAUSE_MS, input());
        expect(owl.gaveUp).toBe(false);
        owl.update(OWL_STRIKE.DEPART_MAX_MS, input());
        expect(owl.update(OWL_STRIKE.WARN_MS, input())).toBe('locked');
    });

    it('comingFrom: the owl itself from the moment it sets off through the swoop\'s way in; edgeArrow() shows it from the view\'s edge', () => {
        const owl = new OwlStrike(OWL_STRIKE);
        const input = { active: true, aim: { x: 500, y: 300 }, facing: 1 as const, view: VIEW };
        expect(owl.comingFrom).toBeNull();
        owl.update(16, input);
        expect(owl.comingFrom).toBeNull();                               // circling: in view anyway
        owl.update(OWL_STRIKE.PAUSE_MS, input);
        expect(owl.comingFrom).toEqual({ x: owl.x, y: owl.y });          // departing
        owl.update(OWL_STRIKE.DEPART_MAX_MS, input);
        expect(owl.comingFrom).toEqual({ x: 500 - OWL_STRIKE.SWOOP.DX, y: 300 - OWL_STRIKE.SWOOP.DY });    // waiting at the start
        owl.update(OWL_STRIKE.WARN_MS, input);
        owl.update(OWL_STRIKE.LOCK_MS, input);
        expect(owl.phase).toBe('swooping');
        owl.update(OWL_STRIKE.SWOOP_MS * 0.25, input);
        expect(owl.comingFrom).toEqual({ x: owl.x, y: owl.y });
        owl.update(OWL_STRIKE.SWOOP_MS * 0.5, input);
        expect(owl.comingFrom).toBeNull();                               // on its way out
        owl.update(OWL_STRIKE.SWOOP_MS, input);
        expect(owl.phase).toBe('leaving');
        expect(owl.comingFrom).toBeNull();
        const view = { x: 1000, y: 1000, width: 480, height: 270 }, I = OWL_STRIKE.ARROW_INSET_PX;
        expect(edgeArrow({ x: 1240, y: 1135 }, view, I)).toBeNull();
        expect(edgeArrow({ x: 900, y: 1135 }, view, I)).toEqual({ x: I, y: 135, angle: Math.PI, side: 'left' });
        expect(edgeArrow({ x: 1700, y: 1135 }, view, I)).toMatchObject({ x: 480 - I, y: 135, side: 'right' });
        const up = edgeArrow({ x: 1100, y: 700 }, view, I)!;
        expect(up.side).toBe('top');
        expect(up.y).toBeCloseTo(I);
        expect(up.x).toBeGreaterThan(I);
        expect(up.x).toBeLessThan(240);                                   // up and to the left
        expect(up.angle).toBeLessThan(-Math.PI / 2);
        // The top edge's own inset (under the HUD's row); the sides keep theirs, and the owl in view still needs no arrow.
        const T = OWL_STRIKE.ARROW_INSET_TOP_PX;
        expect(T).toBeGreaterThan(I);
        const high = edgeArrow({ x: 1100, y: 700 }, view, I, T)!;
        expect(high.side).toBe('top');
        expect(high.y).toBeCloseTo(T);
        expect(high.angle).toBeCloseTo(up.angle);
        expect(edgeArrow({ x: 900, y: 1135 }, view, I, T)).toEqual({ x: I, y: 135, angle: Math.PI, side: 'left' });
        expect(edgeArrow({ x: 1240, y: 1000 + I + 2 }, view, I, T)).toBeNull();                  // in view near the top
        const corner = edgeArrow({ x: 700, y: 800 }, view, I, T)!;                             // up-left: the left edge, below the top's inset
        expect(corner.y).toBeGreaterThanOrEqual(T - 1e-9);
    });

    it('strikeLook(): far and small behind the terrain while it circles, growing as it flies up off the view, full size while it aims, talons out in the swoop, fading as it leaves', () => {
        const L = OWL_STRIKE.LOOK;
        const look = (phase: Parameters<typeof strikeLook>[0]['phase'], elapsedMs = 0, gaveUp = false, scared = false) => strikeLook({ phase, elapsedMs, gaveUp, scared }, OWL_STRIKE, L);
        expect(look('away').frame).toBeNull();
        expect(look('resting').frame).toBeNull();
        expect(look('circling')).toEqual({ frame: 'far', scale: L.FAR.SCALE, front: false, alpha: L.FAR.ALPHA });
        expect(look('departing', 0)).toMatchObject({ frame: 'fly', scale: L.FAR.SCALE, front: false });
        expect(look('departing', L.GROW_MS / 2).scale).toBeCloseTo((L.FAR.SCALE + L.NEAR.SCALE) / 2);
        expect(look('departing', L.GROW_MS)).toMatchObject({ scale: L.NEAR.SCALE, alpha: 1 });
        expect(look('warning')).toEqual({ frame: 'fly', scale: L.NEAR.SCALE, front: true, alpha: 1 });
        expect(look('locked')).toEqual({ frame: 'fly', scale: L.NEAR.SCALE, front: true, alpha: 1 });
        expect(look('leaving', 0, false, true).frame).toBe('scared');
        expect(look('swooping')).toEqual({ frame: 'swoop', scale: L.NEAR.SCALE, front: true, alpha: 1 });
        expect(look('leaving', 0)).toMatchObject({ frame: 'fly', alpha: 1 });
        expect(look('leaving', 0, true).frame).toBe('scared');
        expect(look('leaving', OWL_STRIKE.LEAVE_MS * 0.75).alpha).toBeCloseTo(0.5);
        expect(look('leaving', OWL_STRIKE.LEAVE_MS).alpha).toBe(0);
        expect(L.NEAR.SCALE).toBeGreaterThan(L.FAR.SCALE);
    });

    it('jumping off the vine at the lock gets the cat out (fairness: the climb is not a trap)', () => {
        const off = attack(climber(), 60, c => { c.climbing = false; c.vy = 0; c.vx = -CLIMB.KICK_SPEED; });
        expect(off.phases).toContain('swooping');
        expect(off.hit).toBe(false);
    });
});
