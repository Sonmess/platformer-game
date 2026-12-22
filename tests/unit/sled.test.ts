import { describe, expect, it } from 'vitest';
import { FLAT, surfaceAt, type SlopeGrid, type SlopeProfile } from '../../src/core/slope';
import { Sled, deriveSled, sledHits, sledLead, sledMeets, sledOutcome, surfaceKindAt, type SledEvent, type SledInput, type SledSurface, type SledThing } from '../../src/core/sled';
import { PHYSICS, PLAYER_FEEL, SLED, SLED_FEEL, SLOPE, TILE } from '../../src/config/constants';

// M16 step 3 (ADR 0022): the sled on the slope surface, pure.

const T = TILE, P = SLOPE.PROFILES;
const DOWN: Record<number, readonly number[]> = { 1: [78], 2: [79, 80], 4: [81, 82, 83, 84] };
const UP: Record<number, readonly number[]> = { 1: [85], 2: [86, 87], 4: [88, 89, 90, 91] };
type Op = ['flat', number] | ['down' | 'up', 1 | 2 | 4, number] | ['gap', number, number?] | ['wall', number, number];

/** A course laid out as tools/sled-map.mjs does: a top tile per column (a slope profile or flat), ground below it. */
function course (ops: Op[], startRow = 20, rows = 120): SlopeGrid
{
    const cols: ({ row: number; profile: SlopeProfile } | null)[] = [];
    let row = startRow;
    for (const op of ops) {
        if (op[0] === 'flat') for (let i = 0; i < op[1]; i++) cols.push({ row, profile: FLAT });
        else if (op[0] === 'gap') { for (let i = 0; i < op[1]; i++) cols.push(null); row += op[2] ?? 0; }
        else if (op[0] === 'wall') { row -= op[2]; for (let i = 0; i < op[1]; i++) cols.push({ row, profile: FLAT }); }
        else {
            const [kind, steep, n] = op;
            for (let i = 0; i < n; i++) {
                const k = i % steep;
                if (kind === 'up' && k === 0) row--;
                cols.push({ row, profile: P[(kind === 'down' ? DOWN : UP)[steep][k]] });
                if (kind === 'down' && k === steep - 1) row++;
            }
        }
    }
    return {
        tile: T, cols: cols.length, rows,
        profileAt: (c, r) => { const col = cols[c]; return !col || r < col.row ? null : r === col.row ? col.profile : FLAT; }
    };
}

const NONE: SledInput = { brake: false, push: false };
/** A sled at rest at column `col` (a fraction = inside it): on the surface there, or with `row` at that height (in the air). */
const sledOn = (g: SlopeGrid, col: number, row?: number) => new Sled(g, SLED, col * T, row === undefined ? surfaceAt(g, col * T)! : row * T, { left: 9, right: g.cols * T - 9 });
/** Runs `s` seconds at 60 FPS; returns every event. */
function ride (sled: Sled, s: number, input: SledInput = NONE, fps = 60): SledEvent[]
{
    const out: SledEvent[] = [];
    for (let i = 0, n = Math.round(s * fps); i < n; i++) out.push(...sled.update(1 / fps, input));
    return out;
}
/** Seconds until `done` (or Infinity after `max`), stepping at 60 FPS. */
function timeUntil (sled: Sled, done: () => boolean, input: SledInput = NONE, max = 30): number
{
    for (let t = 0; t < max; t += 1 / 60) {
        if (done()) return t;
        sled.update(1 / 60, input);
    }
    return Infinity;
}

describe('the sled\'s feel (outcomes → forces)', () => {
    it('derives the forces from the outcomes; a 1:4 slope only just keeps it going, the brake holds it on a 1:1 slope', () => {
        const d = deriveSled(SLED_FEEL, T, PHYSICS.gravity, PLAYER_FEEL.maxFallSpeed);
        expect(d.MAX_SPEED).toBe(SLED_FEEL.topSpeedTiles * T);
        expect(d.GRAVITY * Math.sin(Math.atan(0.25))).toBeGreaterThan(d.FRICTION);
        expect(d.GRAVITY * Math.sin(Math.PI / 4)).toBeLessThan(d.FRICTION + d.BRAKE);
        expect(d.AIR_GRAVITY).toBe(PHYSICS.gravity);
    });

    it('down a 1:1 slope it reaches top speed in about topTimeS, and never goes faster', () => {
        const g = course([['flat', 2], ['down', 1, 90]], 2);
        const sled = sledOn(g, 2.5);
        expect(sled.onGround).toBe(true);
        const t = timeUntil(sled, () => sled.speed >= SLED.MAX_SPEED - 1e-6);
        expect(t).toBeGreaterThan(SLED_FEEL.topTimeS - 0.25);
        expect(t).toBeLessThan(SLED_FEEL.topTimeS + 0.25);
        ride(sled, 1);
        expect(sled.speed).toBeCloseTo(SLED.MAX_SPEED, 6);
        expect(sled.angle).toBeCloseTo(Math.PI / 4, 6);
    });

    it('on the flat it coasts about coastTiles from top speed; the brake stops it in about brakeStopS', () => {
        const g = course([['flat', 200]]);
        const coast = sledOn(g, 2);
        coast.speed = SLED.MAX_SPEED;
        expect(timeUntil(coast, () => coast.speed === 0)).toBeLessThan(Infinity);
        expect((coast.x - 2 * T) / T).toBeCloseTo(SLED_FEEL.coastTiles, 0);
        const brake = sledOn(g, 2);
        brake.speed = SLED.MAX_SPEED;
        const events = brake.update(1 / 60, { brake: true, push: false });
        expect(events.map(e => e.type)).toEqual(['brake']);
        expect(brake.braking).toBe(true);
        expect(timeUntil(brake, () => brake.speed === 0, { brake: true, push: false }) + 1 / 60).toBeCloseTo(SLED_FEEL.brakeStopS, 1);
        brake.update(1 / 60, { brake: true, push: false });
        expect(brake.braking).toBe(false);                         // stopped: nothing to brake
    });

    it('stands still on the flat; a push moves it, up to PUSH_SPEED and no faster; on a 1:4 slope it rolls by itself', () => {
        const g = course([['flat', 100]]);
        const sled = sledOn(g, 2);
        ride(sled, 2);
        expect(sled.speed).toBe(0);
        expect(sled.x).toBe(2 * T);
        // (friction takes its bit after the push, so it settles a hair under PUSH_SPEED)
        expect(timeUntil(sled, () => sled.speed >= SLED.PUSH_SPEED - 1, { brake: false, push: true })).toBeCloseTo(SLED_FEEL.pushTimeS, 1);
        ride(sled, 2, { brake: false, push: true });
        expect(sled.speed).toBeLessThanOrEqual(SLED.PUSH_SPEED + 1e-6);
        expect(sled.speed).toBeGreaterThan(SLED.PUSH_SPEED - 2);
        const gentle = course([['down', 4, 120]], 2);
        const roll = sledOn(gentle, 2);
        ride(roll, 1);
        expect(roll.speed).toBeGreaterThan(0);
        expect(roll.speed).toBeLessThan(SLED.PUSH_SPEED);
    });

    it('the brake holds a sled on a 1:1 slope; uphill it slows, stops and rolls back', () => {
        const g = course([['flat', 2], ['down', 1, 40]], 2);
        const held = sledOn(g, 10.5);
        expect(held.angle).toBeCloseTo(Math.PI / 4, 6);
        ride(held, 2, { brake: true, push: false });
        expect(held.speed).toBe(0);
        const hill = course([['flat', 20], ['up', 2, 40]], 40);
        const up = sledOn(hill, 16);
        up.speed = SLED.MAX_SPEED;
        ride(up, 0.3);
        expect(up.angle).toBeLessThan(0);
        const slower = up.speed;
        expect(slower).toBeLessThan(SLED.MAX_SPEED);
        ride(up, 0.3);
        expect(up.speed).toBeLessThan(slower);
        expect(timeUntil(up, () => up.speed < 0)).toBeLessThan(Infinity);
    });
});

describe('flying and landing', () => {
    it('off an edge fast it takes off and flies, then lands on the lower ground keeping its speed along it', () => {
        const g = course([['flat', 30], ['gap', 0, 4], ['flat', 80]], 20);
        const sled = sledOn(g, 10);
        sled.speed = SLED.MAX_SPEED * 0.8;
        const events = ride(sled, 2);
        const kinds = events.map(e => e.type);
        expect(kinds).toEqual(['takeoff', 'land']);
        const off = events[0] as Extract<SledEvent, { type: 'takeoff' }>;
        expect(off.x).toBeCloseTo(30 * T, -1);
        const land = events[1] as Extract<SledEvent, { type: 'land' }>;
        expect(land.y).toBe(24 * T);
        expect(land.x).toBeGreaterThan(30 * T + 2 * T);           // flew a way past the edge
        expect(sled.onGround).toBe(true);
    });

    it('slowly over an edge it only drops down the step; over a pit it falls', () => {
        const step = course([['flat', 10], ['gap', 0, 1], ['flat', 10]]);
        const slow = sledOn(step, 9.5);
        slow.speed = 40;
        ride(slow, 1.5);
        expect(slow.y).toBe(21 * T);
        expect(slow.onGround).toBe(true);
        const pit = course([['flat', 10], ['gap', 10]], 20, 40);
        const fall = sledOn(pit, 9.5);
        fall.speed = 60;
        const events = ride(fall, 2);
        expect(events.map(e => e.type)).toEqual(['takeoff']);
        expect(fall.y).toBeGreaterThan(40 * T);                    // below the map: Game calls it a pit
    });

    it('a kicker throws it up over a gap; it lands beyond on the slope there', () => {
        const g = course([['flat', 4], ['down', 1, 20], ['up', 2, 2], ['gap', 6, 3], ['down', 2, 40]], 2);
        const sled = sledOn(g, 4.5);
        const events = ride(sled, 4);
        const off = events.find(e => e.type === 'takeoff') as Extract<SledEvent, { type: 'takeoff' }>;
        expect(off).toBeTruthy();
        expect(off.vy).toBeLessThan(0);                            // upward, off the lip
        expect(off.x).toBeCloseTo(26 * T, -1);
        const land = events.find(e => e.type === 'land') as Extract<SledEvent, { type: 'land' }>;
        expect(land.x).toBeGreaterThan(32 * T);                    // past the gap
        expect(land.hard).toBe(false);                             // onto a slope going its way: soft
        expect(sled.onGround).toBe(true);
    });

    it('a hard landing (fast into the ground) keeps less speed; it never hurts (no such event)', () => {
        const g = course([['flat', 20], ['gap', 0, 12], ['flat', 80]], 10);
        const sled = sledOn(g, 18);
        sled.speed = 100;
        const events = ride(sled, 2);
        const land = events.find(e => e.type === 'land') as Extract<SledEvent, { type: 'land' }>;
        expect(land.hard).toBe(true);
        expect(land.impact).toBeGreaterThan(SLED.HARD_LAND_SPEED);
        expect(events.map(e => e.type)).toEqual(['takeoff', 'land']);
    });

    it('a wall stops it (on the ground and in the air)', () => {
        const g = course([['flat', 20], ['wall', 10, 3]]);
        const sled = sledOn(g, 10);
        sled.speed = 200;
        ride(sled, 1);
        expect(sled.speed).toBe(0);
        expect(sled.x).toBeLessThanOrEqual(20 * T);
        expect(sled.x).toBeGreaterThan(19 * T);
        expect(sled.y).toBe(20 * T);
        const air = sledOn(g, 15, 18);                             // falling toward the flat, sliding into the wall
        expect(air.onGround).toBe(false);
        ride(air, 1);
        expect(air.x).toBeLessThanOrEqual(20 * T);
        expect(air.onGround).toBe(true);
    });

    it('the drawing turns toward the slope and, in the air, toward the flight (no further than AIR_TILT_MAX)', () => {
        const g = course([['flat', 4], ['down', 1, 30], ['gap', 120, 0]], 2, 80);
        const sled = sledOn(g, 4.5);
        ride(sled, 0.6);
        expect(sled.tilt).toBeCloseTo(Math.PI / 4, 2);
        ride(sled, 3.5);                                           // off the slope's end (~3.1 s) and well into the flight
        expect(sled.onGround).toBe(false);
        expect(Math.abs(sled.tilt)).toBeLessThanOrEqual(SLED.AIR_TILT_MAX + 1e-9);
    });
});

describe('the same ride at any frame rate', () => {
    it('30, 60 and 144 FPS end in the same place (fixed steps)', () => {
        const g = course([['flat', 4], ['down', 4, 8], ['down', 2, 16], ['up', 2, 4], ['gap', 6, 4], ['down', 1, 12], ['flat', 200]], 4);
        const at = (fps: number) => {
            const sled = sledOn(g, 2);
            ride(sled, 1, { brake: false, push: true }, fps);
            ride(sled, 5, NONE, fps);
            return sled;
        };
        const a = at(30), b = at(60), c = at(144);
        expect(Math.abs(a.x - b.x)).toBeLessThan(4);
        expect(Math.abs(c.x - b.x)).toBeLessThan(4);
        expect(Math.abs(a.y - b.y)).toBeLessThan(2);
        expect(Math.abs(c.y - b.y)).toBeLessThan(2);
        expect(b.x).toBeGreaterThan(30 * T);                       // it did go a long way
    });
});

describe('the camera\'s lead', () => {
    it('ahead by the speed and down while going down, both capped; a little up at rest', () => {
        const C = SLED.CAMERA;
        expect(sledLead(0, 0, C)).toEqual({ x: 0, y: C.REST_UP_PX });
        expect(sledLead(100, 0, C).x).toBeCloseTo(100 * C.LEAD_S, 6);
        expect(sledLead(10000, 10000, C)).toEqual({ x: C.MAX_LEAD_PX, y: C.REST_UP_PX - C.MAX_DOWN_PX });
        expect(sledLead(-200, -200, C)).toEqual({ x: 0, y: C.REST_UP_PX });
    });
});

describe('jump, duck and things on the track (step 4)', () => {
    it('a jump lifts it about jumpTiles off the flat and keeps its speed; not while ducking', () => {
        const g = course([['flat', 200]]);
        const sled = sledOn(g, 4);
        sled.speed = 200;
        const ground = sled.y;
        const events = sled.update(1 / 60, { brake: false, push: false, jump: true });
        expect(events.map(e => e.type)).toEqual(['jump']);
        expect(sled.onGround).toBe(false);
        let top = ground;
        for (let i = 0; i < 60 && !sled.onGround; i++) { sled.update(1 / 60, NONE); top = Math.min(top, sled.y); }
        expect(Math.abs((ground - top) / T - SLED_FEEL.jumpTiles)).toBeLessThan(0.1);    // stepped: a hair lower
        expect(sled.onGround).toBe(true);
        expect(sled.speed).toBeGreaterThan(180);                       // the flat landing keeps the speed (friction aside)
        const low = sledOn(g, 4);
        expect(low.update(1 / 60, { brake: false, push: false, jump: true, duck: true }).map(e => e.type)).toEqual(['duck']);
        expect(low.onGround).toBe(true);
        expect(low.ducking).toBe(true);
    });

    it('a press just before landing jumps on landing; just after rolling off an edge it still jumps (once)', () => {
        const g = course([['flat', 40], ['gap', 0, 1], ['flat', 80]]);
        const sled = sledOn(g, 4);
        sled.speed = 200;
        sled.update(1 / 60, { brake: false, push: false, jump: true });
        while (!sled.onGround) {
            const vy = sled.vy;
            const events = sled.update(1 / 60, { brake: false, push: false, jump: vy > 0 && sled.y > sledOn(g, 4).y - 6 });
            if (events.some(e => e.type === 'land')) { expect(events.map(e => e.type)).toContain('jump'); break; }
        }
        expect(sled.onGround).toBe(false);                             // bounced straight into the next jump
        const edge = sledOn(g, 39.5);
        edge.speed = 150;
        let off = false;
        for (let i = 0; i < 20 && !off; i++) off = edge.update(1 / 60, NONE).some(e => e.type === 'takeoff');
        expect(off).toBe(true);
        expect(edge.update(1 / 60, { brake: false, push: false, jump: true }).map(e => e.type)).toEqual(['jump']);
        expect(edge.vy).toBeLessThan(0);
        expect(edge.update(1 / 60, { brake: false, push: false, jump: true }).map(e => e.type)).toEqual([]);   // no second one
    });

    it('the box is the cat on the runners, lower while ducking; a thing grazed by the inset is not hit', () => {
        const g = course([['flat', 20]]);
        const sled = sledOn(g, 4);
        const B = SLED.BOX;
        expect(sled.box(B)).toEqual({ left: 4 * T - B.WIDTH / 2, right: 4 * T + B.WIDTH / 2, top: sled.y - B.HEIGHT, bottom: sled.y });
        sled.update(1 / 60, { brake: false, push: false, duck: true });
        expect(sled.box(B).top).toBe(sled.y - B.DUCK_HEIGHT);
        const branch: SledThing = { kind: 'branch', x: 4 * T - 8, y: sled.y - 3 * T, width: 16, height: 3 * T - 10 };
        expect(sledHits(sled.box(B), branch, SLED.THING_INSET_PX)).toBe(false);    // ducked under it
        sled.update(1 / 60, NONE);
        expect(sledHits(sled.box(B), branch, SLED.THING_INSET_PX)).toBe(true);     // sitting up: into it
        const graze: SledThing = { kind: 'rock', x: 4 * T + B.WIDTH / 2 - 1, y: sled.y - 8, width: 12, height: 8 };
        expect(sledHits(sled.box(B), graze, SLED.THING_INSET_PX)).toBe(false);
    });

    it('a bump trips (slower, a wobble), anything else crashes; sledMeets skips the things already done', () => {
        expect(sledOutcome('bump')).toBe('stumble');
        expect((['rock', 'stump', 'log', 'branch'] as const).map(sledOutcome)).toEqual(['crash', 'crash', 'crash', 'crash']);
        const g = course([['flat', 20]]);
        const sled = sledOn(g, 4);
        sled.speed = 200;
        sled.stumble();
        expect(sled.speed).toBeCloseTo(200 * SLED_FEEL.stumbleKeep, 6);
        expect(sled.stumbleMs).toBe(SLED_FEEL.stumbleMs);
        ride(sled, 1);
        expect(sled.stumbleMs).toBe(0);
        const things = [{ kind: 'bump' as const, x: 0, y: 0, width: 400, height: 400, done: true }, { kind: 'rock' as const, x: 0, y: 0, width: 400, height: 400, done: false }];
        expect(sledMeets(sled.box(SLED.BOX), things, 2, t => t.done).map(t => t.kind)).toEqual(['rock']);
    });

    it('a ledge assist (2026-12-19): in the air into a face just under its top, onto the top; deeper under it, a wall', () => {
        const g = course([['flat', 20], ['gap', 2], ['flat', 20]]);               // off an edge: falling short of the far side
        const fly = (t: typeof SLED, v: number) => {
            const s = new Sled(g, t, 18 * T, 20 * T, { left: 9, right: g.cols * T - 9 });
            s.speed = v;
            let walled = false;
            for (let i = 0; i < 120; i++) { s.update(1 / 60, NONE); if (s.wallImpact > 0) walled = true; }
            return { walled, y: s.y };
        };
        const speeds = Array.from({ length: 201 }, (_, i) => 100 + i * 2);
        const rescued = speeds.filter(v => fly({ ...SLED, LEDGE_ASSIST_PX: 0 }, v).walled && !fly(SLED, v).walled);
        expect(rescued.length).toBeGreaterThan(0);
        for (const v of rescued) expect(fly(SLED, v).y, `${v} px/s`).toBe(20 * T);   // on the far side's top
        expect(speeds.some(v => fly(SLED, v).walled)).toBe(true);                    // slower, far under the top: a wall
    });

    it('falling into a pit\'s far side under its top is a wall: it slides down the face, never onto a tile inside it', () => {
        // 2026-12-22 playtest (L8's pit, 8 columns, 1 row down): the sled found a tile inside the face as "the top" and
        // stuck in the wall. Every speed that hits the face goes on down the bottomless pit.
        const g = course([['flat', 20], ['gap', 8, 1], ['flat', 20]]);
        for (let v = 60; v <= 400; v += 10) {
            const s = new Sled(g, SLED, 19 * T, 20 * T, { left: 9, right: g.cols * T - 9 });
            s.speed = v;
            let walled = false;
            for (let i = 0; i < 240 && s.y < 100 * T; i++) { s.update(1 / 60, NONE); if (s.wallImpact > 0) walled = true; }
            if (!walled) continue;
            expect(s.onGround, `${v} px/s`).toBe(false);
            expect(s.x, `${v} px/s`).toBeLessThanOrEqual(28 * T);
            expect(s.y, `${v} px/s`).toBeGreaterThan(40 * T);
        }
    });

    it('a wall records how fast it was hit', () => {
        const g = course([['flat', 20], ['wall', 10, 3]]);
        const sled = sledOn(g, 18);
        sled.speed = 150;
        let impact = 0;
        for (let i = 0; i < 60; i++) { sled.update(1 / 60, NONE); impact = Math.max(impact, sled.wallImpact); }
        expect(impact).toBeGreaterThan(SLED.CRASH_SPEED);
        expect(sled.wallImpact).toBe(0);                               // only in the update it happened
    });
});

describe('surfaces (step 6)', () => {
    const everywhere = (kind: SledSurface['kind']): SledSurface[] => [{ kind, left: 0, right: 1e6, top: 0, bottom: 1e6 }];
    const on = (g: SlopeGrid, col: number, surfaces: SledSurface[]) => { const s = sledOn(g, col); s.surfaces = surfaces; s.place(s.x, s.y); return s; };

    it('the derived friction follows the coast distance; ice brakes weakly, every brake stops in its time', () => {
        const S = SLED.SURFACES;
        expect(S.ice.FRICTION).toBeLessThan(SLED.FRICTION);
        for (const k of ['powder', 'grass', 'needles', 'mud'] as const) expect(S[k].FRICTION).toBeGreaterThan(SLED.FRICTION);
        expect(S.ice.FRICTION + S.ice.BRAKE).toBeLessThan((SLED.FRICTION + SLED.BRAKE) / 2);
        for (const [k, f] of Object.entries(SLED_FEEL.surfaces)) expect(S[k as keyof typeof S].FRICTION + S[k as keyof typeof S].BRAKE).toBeCloseTo(SLED.MAX_SPEED / f.brakeStopS, 3);
    });

    it('down a 1:2 slope ice is faster than snow, powder slower, mud stops it', () => {
        const g = course([['flat', 4], ['down', 2, 120]]);
        const after = (surfaces: SledSurface[]) => { const s = on(g, 4.5, surfaces); s.speed = 150; ride(s, 2); return s.speed; };
        const snow = after([]), ice = after(everywhere('ice')), powder = after(everywhere('powder')), mud = after(everywhere('mud'));
        expect(ice).toBeGreaterThan(snow + 20);
        expect(powder).toBeLessThan(snow - 20);
        expect(mud).toBeLessThan(150);
    });

    it('on ice the brake takes much longer to stop it; the paw still pushes off in mud', () => {
        const g = course([['flat', 200]]);
        const stop = (surfaces: SledSurface[]) => { const s = on(g, 5, surfaces); s.speed = 300; return timeUntil(s, () => s.speed === 0, { brake: true, push: false }); };
        expect(stop(everywhere('ice'))).toBeGreaterThan(2 * stop([]));
        const mud = on(g, 5, everywhere('mud'));
        ride(mud, 1, { brake: false, push: true });
        expect(mud.speed).toBeGreaterThan(SLED.PUSH_SPEED * 0.9);
    });

    it('riding onto a surface and off it again is told; the surface is looked up at the feet', () => {
        const g = course([['flat', 60]]);
        const zone: SledSurface = { kind: 'ice', left: 10 * T, right: 20 * T, top: 19 * T, bottom: 20 * T };
        expect(surfaceKindAt([zone], 15 * T, 20 * T)).toBe('ice');
        expect(surfaceKindAt([zone], 25 * T, 20 * T)).toBeNull();
        const s = on(g, 5, [zone]);
        expect(s.surface).toBeNull();
        s.speed = 200;
        const kinds = ride(s, 2).filter(e => e.type === 'surface').map(e => (e as { kind: string | null }).kind);
        expect(kinds).toEqual(['ice', null]);
    });
});
