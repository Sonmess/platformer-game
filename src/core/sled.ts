import { slopeAt, solidAt, surfaceAt, type SlopeGrid } from './slope';

/**
 * The sled ride (M16 step 3, ADR 0022): a sled on the surface of src/core/slope.ts. Pure, Phaser-free.
 *
 * On the ground it keeps one speed along the surface (`speed`, + = right): the slope pulls it (gravity × sin of the
 * angle), friction and the brake slow it (never past a stop), a push with the paw speeds it up only up to `PUSH_SPEED`,
 * and it never goes faster than `MAX_SPEED`. Where the ground falls away faster than the sled would fall (an edge, a
 * kicker's lip, a pit), it takes off and flies as a thrown stone; landing keeps the part of its speed along the slope it
 * lands on (a hard landing, fast into the slope, keeps less). Walls (ground above the sled in front of it) stop it.
 * It steps in fixed steps (`STEP_S`), whatever the frame rate: the same ride at 30, 60 or 144 FPS.
 *
 * Step 4: the cat jumps with the sled (lower than on its paws; a press just before landing or just after an edge still
 * counts) and ducks (lower, no jump meanwhile). Things on the track (`SledThing`): a rock, stump or log is jumped, a
 * branch at head height is ducked under, a bump trips the sled (slower, the cat wobbles); `sledMeets()` says which the
 * sled's box touches. A wall stops it; `wallImpact` says how fast it hit (Game makes a crash of it).
 */

/** Designer-facing outcomes (constants SLED_FEEL); the forces come from `deriveSled()`. */
export interface SledFeel
{
    /** Top speed in tiles per second. */
    topSpeedTiles: number;
    /** Seconds from a stop to top speed down a 1:1 slope. */
    topTimeS: number;
    /** Tiles a sled at top speed coasts on the flat before it stops. */
    coastTiles: number;
    /** Seconds the brake takes to stop a sled at top speed on the flat. */
    brakeStopS: number;
    /** A push with the paw: up to this speed (tiles per second), reached on the flat in `pushTimeS`. */
    pushSpeedTiles: number;
    pushTimeS: number;
    /** Into the slope faster than this (px/s) is a hard landing; it keeps this share of its speed along the slope. */
    hardLandSpeed: number;
    hardLandKeep: number;
    /** The ground may fall away from the sled's arc by this much (px) in one step before it takes off. */
    stickPx: number;
    /** The fixed step (s). */
    stepS: number;
    /** A jump with the sled: this high (tiles); a press up to `jumpBufferS` before landing or `coyoteS` after leaving the
     *  ground without a jump still jumps. */
    jumpTiles: number;
    jumpBufferS: number;
    coyoteS: number;
    /** In the air into a face whose top is at most this far (px) above the runners: onto its top, not a crash (a ledge
     *  assist: a jump that only just falls short of a ledge or a pit's far side still makes it). */
    ledgeAssistPx: number;
    /** A bump keeps this share of the speed; the cat wobbles this long. */
    stumbleKeep: number;
    stumbleMs: number;
    /** How fast the sled turns to the slope or its flight (degrees per second); in the air at most this tilted. */
    tiltRateDeg: number;
    airTiltMaxDeg: number;
    /** Step 6: the track's surfaces other than plain snow, each as how far a sled at top speed coasts on the flat
     *  (tiles) and how long the brake takes to stop it from top speed (s). */
    surfaces: Record<SledSurfaceKind, SledSurfaceFeel>;
}

/** A surface other than plain snow (step 6): ice is faster and brakes badly, the rest are slower. */
export const SLED_SURFACE_KINDS = ['ice', 'powder', 'grass', 'needles', 'mud'] as const;
export type SledSurfaceKind = typeof SLED_SURFACE_KINDS[number];
export interface SledSurfaceFeel { coastTiles: number; brakeStopS: number }
/** A stretch of a surface (a Tiled rectangle): the sled's feet inside it ride on `kind`. */
export interface SledSurface { kind: SledSurfaceKind; left: number; right: number; top: number; bottom: number }

export interface SledTuning
{
    /** px/s and px/s² */
    MAX_SPEED: number;
    /** Along a slope: GRAVITY × sin(angle). */
    GRAVITY: number;
    FRICTION: number;
    BRAKE: number;
    PUSH: number;
    PUSH_SPEED: number;
    /** In the air. */
    AIR_GRAVITY: number;
    MAX_FALL: number;
    HARD_LAND_SPEED: number;
    HARD_LAND_KEEP: number;
    STICK_PX: number;
    STEP_S: number;
    /** px/s up, and s */
    JUMP_SPEED: number;
    JUMP_BUFFER_S: number;
    COYOTE_S: number;
    LEDGE_ASSIST_PX: number;
    STUMBLE_KEEP: number;
    STUMBLE_MS: number;
    /** rad/s and rad */
    TILT_RATE: number;
    AIR_TILT_MAX: number;
    /** Friction and brake (px/s²) on each surface other than snow. */
    SURFACES: Record<SledSurfaceKind, { FRICTION: number; BRAKE: number }>;
}

const DEG = Math.PI / 180;

/** The forces from the outcomes; `airGravity` and `maxFall` are the game's own (the cat's fall). */
export function deriveSled (feel: SledFeel, tile: number, airGravity: number, maxFall: number): SledTuning
{
    const MAX_SPEED = feel.topSpeedTiles * tile;
    const FRICTION = MAX_SPEED * MAX_SPEED / (2 * feel.coastTiles * tile);
    const PUSH_SPEED = feel.pushSpeedTiles * tile;
    return {
        MAX_SPEED,
        GRAVITY: (MAX_SPEED / feel.topTimeS + FRICTION) / Math.sin(Math.PI / 4),
        FRICTION,
        BRAKE: MAX_SPEED / feel.brakeStopS - FRICTION,
        PUSH: PUSH_SPEED / feel.pushTimeS + FRICTION,
        PUSH_SPEED,
        AIR_GRAVITY: airGravity,
        MAX_FALL: maxFall,
        HARD_LAND_SPEED: feel.hardLandSpeed,
        HARD_LAND_KEEP: feel.hardLandKeep,
        STICK_PX: feel.stickPx,
        STEP_S: feel.stepS,
        JUMP_SPEED: Math.sqrt(2 * airGravity * feel.jumpTiles * tile),
        JUMP_BUFFER_S: feel.jumpBufferS,
        COYOTE_S: feel.coyoteS,
        LEDGE_ASSIST_PX: feel.ledgeAssistPx,
        STUMBLE_KEEP: feel.stumbleKeep,
        STUMBLE_MS: feel.stumbleMs,
        TILT_RATE: feel.tiltRateDeg * DEG,
        AIR_TILT_MAX: feel.airTiltMaxDeg * DEG,
        SURFACES: Object.fromEntries(SLED_SURFACE_KINDS.map(k => {
            const f = MAX_SPEED * MAX_SPEED / (2 * feel.surfaces[k].coastTiles * tile);
            return [k, { FRICTION: f, BRAKE: Math.max(0, MAX_SPEED / feel.surfaces[k].brakeStopS - f) }];
        })) as SledTuning['SURFACES']
    };
}

/** px: the feet count as on a surface this far below its rectangle too (the runners sit on its bottom edge). */
const SURFACE_SLACK_PX = 2;

/** The surface at the feet (x, y), null = plain snow; the first rectangle listed wins. */
export function surfaceKindAt (surfaces: readonly SledSurface[], x: number, y: number): SledSurfaceKind | null
{
    const s = surfaces.find(z => x >= z.left && x < z.right && y >= z.top && y <= z.bottom + SURFACE_SLACK_PX);
    return s ? s.kind : null;
}

export interface SledInput
{
    /** ← held: brake. */
    brake: boolean;
    /** → held: push with the paw (on the ground, below PUSH_SPEED). */
    push: boolean;
    /** Jump pressed this frame (space / Z / ↑). */
    jump?: boolean;
    /** ↓ held: duck (no jump meanwhile). */
    duck?: boolean;
}

export type SledEvent =
    | { type: 'takeoff'; x: number; y: number; vx: number; vy: number }
    | { type: 'land'; x: number; y: number; impact: number; hard: boolean }
    | { type: 'brake'; x: number; y: number }
    | { type: 'jump'; x: number; y: number }
    | { type: 'duck'; x: number; y: number }
    | { type: 'surface'; x: number; y: number; kind: SledSurfaceKind | null };

/** A step's time is capped (a long hitch does not throw the sled across the map). */
const MAX_CATCH_UP_S = 0.25;
/** px: how far above the sled's feet the ground ahead is looked for (a 1:1 slope rises a px per px, plus this). */
const LOOK_UP_PX = 1;

export class Sled
{
    /** The feet (the runners' bottom), px. */
    x: number;
    y: number;
    onGround = false;
    /** Along the ground (+ = right), px/s; on the ground only. */
    speed = 0;
    /** In the air, px/s. */
    private airVx = 0;
    private airVy = 0;
    /** The ground's angle under the sled (radians, + = falling to the right); 0 in the air. */
    angle = 0;
    /** How the sled is drawn: turns toward the slope (or its flight) at TILT_RATE. */
    tilt = 0;
    braking = false;
    pushing = false;
    /** Stopped by a wall in the latest step. */
    walled = false;
    /** How fast (px/s) the sled ran into a wall during the latest update (0 = it did not). */
    wallImpact = 0;
    /** ↓ held: the cat lies low on the sled. */
    ducking = false;
    /** Wobbling after a bump (ms left). */
    stumbleMs = 0;
    private acc = 0;
    /** s a jump press is still remembered; s in the air since leaving the ground; whether that was a jump. */
    private jumpWantS = 0;
    private airS = 0;
    private jumped = false;
    /** Step 6: the stretches of other surfaces, and the one under the sled now (null = snow; kept while in the air). */
    surfaces: readonly SledSurface[] = [];
    surface: SledSurfaceKind | null = null;

    constructor (readonly grid: SlopeGrid, private readonly t: SledTuning, x: number, y: number, private readonly bounds: { left: number; right: number })
    {
        this.x = x;
        this.y = y;
        this.place(x, y);
    }

    /** px/s, the sled's velocity whether on the ground or in the air. */
    get vx (): number { return this.onGround ? this.speed * Math.cos(this.angle) : this.airVx; }
    get vy (): number { return this.onGround ? this.speed * Math.sin(this.angle) : this.airVy; }
    /** px/s² sideways the sled would gain coasting from here (the slope's pull less the surface's friction; 0 in the air):
     *  what a snow cap reckons with (step 6). */
    get coastAx (): number
    {
        if (!this.onGround) return 0;
        const on = this.surface ? this.t.SURFACES[this.surface] : this.t;
        const pull = this.t.GRAVITY * Math.sin(this.angle);
        const along = this.speed !== 0 ? pull - Math.sign(this.speed) * on.FRICTION : Math.abs(pull) > on.FRICTION ? pull - Math.sign(pull) * on.FRICTION : 0;
        return along * Math.cos(this.angle);
    }

    /** Put the sled at rest at its feet (x, y): on the ground if the surface is right there, else falling. */
    place (x: number, y: number): void
    {
        this.x = x;
        this.y = y;
        this.speed = this.airVx = this.airVy = 0;
        this.acc = this.jumpWantS = this.stumbleMs = 0;
        this.ducking = false;
        this.jumped = true;         // no coyote jump out of a placement
        const s = surfaceAt(this.grid, x, y - this.t.STICK_PX);
        this.onGround = s !== null && s <= y + this.t.STICK_PX;
        if (this.onGround) {
            this.y = s!;
            this.angle = this.tilt = slopeAt(this.grid, x, y - this.t.STICK_PX)!;
        } else this.angle = 0;
        this.surface = surfaceKindAt(this.surfaces, this.x, this.y);
    }

    /** Run `dtS` of the ride in fixed steps; returns what happened (in order). */
    update (dtS: number, input: SledInput): SledEvent[]
    {
        const out: SledEvent[] = [];
        this.wallImpact = 0;
        this.stumbleMs = Math.max(0, this.stumbleMs - dtS * 1000);
        const duck = input.duck === true;
        if (duck && !this.ducking) out.push({ type: 'duck', x: this.x, y: this.y });
        this.ducking = duck;
        if (input.jump && !duck) this.jumpWantS = this.t.JUMP_BUFFER_S;
        this.acc = Math.min(this.acc + dtS, MAX_CATCH_UP_S);
        const h = this.t.STEP_S;
        while (this.acc >= h - 1e-9) {
            this.acc -= h;
            if (this.onGround) this.groundStep(h, input, out);
            else this.airStep(h, out);
            this.turn(h);
            this.jumpWantS = Math.max(0, this.jumpWantS - h);
        }
        return out;
    }

    private groundStep (h: number, input: SledInput, out: SledEvent[]): void
    {
        const t = this.t;
        if (this.jumpWantS > 0 && !this.ducking) {
            // Up with the sled, keeping its speed along the slope.
            this.jumpWantS = 0;
            this.airVx = this.speed * Math.cos(this.angle);
            this.airVy = this.speed * Math.sin(this.angle) - t.JUMP_SPEED;
            this.takeOff(true);
            out.push({ type: 'jump', x: this.x, y: this.y });
            return this.airStep(h, out);
        }
        const braking = input.brake && this.speed !== 0;
        if (braking && !this.braking) out.push({ type: 'brake', x: this.x, y: this.y });
        this.braking = braking;
        this.pushing = input.push && this.speed < t.PUSH_SPEED;
        const on = this.surface ? t.SURFACES[this.surface] : t;
        let s = this.speed + t.GRAVITY * Math.sin(this.angle) * h;
        // The paw adds only up to PUSH_SPEED, and pushes as well on any surface (it makes up for the extra friction).
        if (this.pushing) s = Math.min(s + (t.PUSH + on.FRICTION - t.FRICTION) * h, Math.max(s, t.PUSH_SPEED));
        const resist = (on.FRICTION + (input.brake ? on.BRAKE : 0)) * h;
        s = Math.abs(s) <= resist ? 0 : s - Math.sign(s) * resist;
        s = Math.max(-t.MAX_SPEED, Math.min(t.MAX_SPEED, s));
        const vx = s * Math.cos(this.angle), vy = s * Math.sin(this.angle);
        const nx = this.clampX(this.x + vx * h);
        if (nx !== this.x + vx * h) s = 0;
        const from = this.y - Math.abs(nx - this.x) - LOOK_UP_PX;
        this.walled = solidAt(this.grid, nx, from);
        if (this.walled) {
            this.wallImpact = Math.max(this.wallImpact, Math.abs(s));
            this.speed = 0;
            return;
        }
        const ground = surfaceAt(this.grid, nx, from);
        const arcY = this.y + vy * h + t.AIR_GRAVITY * h * h / 2;
        if (ground === null || ground - arcY > t.STICK_PX) {
            this.airVx = vx;
            this.airVy = vy + t.AIR_GRAVITY * h;
            this.takeOff(false);
            this.x = nx;
            this.y = arcY;
            out.push({ type: 'takeoff', x: this.x, y: this.y, vx: this.airVx, vy: this.airVy });
            return;
        }
        this.speed = s;
        this.x = nx;
        this.y = ground;
        this.angle = slopeAt(this.grid, nx, from)!;
        this.touchSurface(out);
    }

    /** On the ground: the surface under the feet; a change is told (`surface`, null = back on snow). */
    private touchSurface (out: SledEvent[]): void
    {
        const kind = surfaceKindAt(this.surfaces, this.x, this.y);
        if (kind === this.surface) return;
        this.surface = kind;
        out.push({ type: 'surface', x: this.x, y: this.y, kind });
    }

    private takeOff (jumped: boolean): void
    {
        this.onGround = false;
        this.speed = 0;
        this.angle = 0;
        this.braking = this.pushing = false;
        this.airS = 0;
        this.jumped = jumped;
    }

    private airStep (h: number, out: SledEvent[]): void
    {
        const t = this.t;
        this.walled = false;
        this.airS += h;
        if (this.jumpWantS > 0 && !this.jumped && !this.ducking && this.airS <= t.COYOTE_S) {
            // Just off an edge (not by a jump): it still jumps.
            this.jumpWantS = 0;
            this.jumped = true;
            this.airVy = Math.min(this.airVy, 0) - t.JUMP_SPEED;
            out.push({ type: 'jump', x: this.x, y: this.y });
        }
        this.airVy = Math.min(this.airVy + t.AIR_GRAVITY * h, t.MAX_FALL);
        let nx = this.clampX(this.x + this.airVx * h);
        if (nx !== this.x + this.airVx * h) this.airVx = 0;
        const ny = this.y + this.airVy * h;
        if (solidAt(this.grid, nx, ny)) {
            // Into the ground: onto its surface if that is no higher than a slope could be (it came down onto it) or a
            // ledge assist above the runners, else a wall.
            const reach = Math.abs(nx - this.x) + LOOK_UP_PX + t.LEDGE_ASSIST_PX;
            const top = surfaceAt(this.grid, nx, Math.min(this.y, ny) - reach);
            // A top with ground right above it is a tile inside the face, not its surface (2026-12-22: falling into a
            // pit's far side, the sled landed on one and stuck inside the wall): a wall too.
            if (top === null || top > ny || top < Math.min(this.y, ny) - reach || solidAt(this.grid, nx, top - 1)) {
                this.walled = true;
                this.wallImpact = Math.max(this.wallImpact, Math.abs(this.airVx));
                this.airVx = 0;
                nx = this.x;
                if (solidAt(this.grid, nx, ny)) return this.land(nx, surfaceAt(this.grid, nx, this.y - LOOK_UP_PX) ?? ny, out);
                this.y = ny;
                return;
            }
            return this.land(nx, top, out);
        }
        this.x = nx;
        this.y = ny;
    }

    private land (x: number, y: number, out: SledEvent[]): void
    {
        const t = this.t;
        const angle = slopeAt(this.grid, x, y - LOOK_UP_PX) ?? 0;
        const along = this.airVx * Math.cos(angle) + this.airVy * Math.sin(angle);
        const impact = -this.airVx * Math.sin(angle) + this.airVy * Math.cos(angle);
        const hard = impact > t.HARD_LAND_SPEED;
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.onGround = true;
        this.speed = Math.max(-t.MAX_SPEED, Math.min(t.MAX_SPEED, along * (hard ? t.HARD_LAND_KEEP : 1)));
        this.airVx = this.airVy = 0;
        out.push({ type: 'land', x, y, impact, hard });
        this.touchSurface(out);
    }

    /** A bump: slower (on the ground or in the air), and the cat wobbles a while. */
    stumble (): void
    {
        if (this.onGround) this.speed *= this.t.STUMBLE_KEEP;
        else this.airVx *= this.t.STUMBLE_KEEP;
        this.stumbleMs = this.t.STUMBLE_MS;
    }

    /** The box things on the track hit: the cat on the runners, lower while ducking. */
    box (size: SledBoxSize): SledBox
    {
        const half = size.WIDTH / 2;
        return { left: this.x - half, right: this.x + half, top: this.y - (this.ducking ? size.DUCK_HEIGHT : size.HEIGHT), bottom: this.y };
    }

    /** The drawing turns toward the slope, or in the air toward its flight (no further than AIR_TILT_MAX). */
    private turn (h: number): void
    {
        const t = this.t;
        const target = this.onGround ? this.angle
            : Math.abs(this.airVx) < 1 ? this.tilt
                : Math.max(-t.AIR_TILT_MAX, Math.min(t.AIR_TILT_MAX, Math.atan2(this.airVy, this.airVx)));
        const max = t.TILT_RATE * h;
        this.tilt += Math.max(-max, Math.min(max, target - this.tilt));
    }

    private clampX (x: number): number
    {
        return Math.max(this.bounds.left, Math.min(this.bounds.right, x));
    }
}

/** Where the camera leads a sled (px of the view's centre ahead of / above the cat; + y = above). */
/** RATE = the camera's per-frame (60 FPS) approach to the lead. */
export interface SledCamera { LEAD_S: number; MAX_LEAD_PX: number; REST_UP_PX: number; DOWN_S: number; MAX_DOWN_PX: number; RATE: number }

/** The camera's lead for a sled going (vx, vy): ahead by its speed, and down while it goes down (a tall level). */
export function sledLead (vx: number, vy: number, c: SledCamera): { x: number; y: number }
{
    return {
        x: Math.max(0, Math.min(c.MAX_LEAD_PX, vx * c.LEAD_S)),
        y: c.REST_UP_PX - Math.max(0, Math.min(c.MAX_DOWN_PX, vy * c.DOWN_S))
    };
}

/** Things on the sled track (Tiled rectangles; the bottom on the ground). Rock, stump, log: jump; branch: duck; bump: trips. */
export const SLED_THING_KINDS = ['rock', 'stump', 'log', 'branch', 'bump'] as const;
export type SledThingKind = typeof SLED_THING_KINDS[number];
export interface SledThing { kind: SledThingKind; x: number; y: number; width: number; height: number }
export interface SledBox { left: number; right: number; top: number; bottom: number }
/** The cat on the sled, px: as wide and tall as its hitbox, lower while ducking. */
export interface SledBoxSize { WIDTH: number; HEIGHT: number; DUCK_HEIGHT: number }

/** Whether the sled's box touches a thing (the thing's box shrunk by `inset` px on each side: grazing is fine). */
export function sledHits (box: SledBox, thing: SledThing, inset: number): boolean
{
    return box.right > thing.x + inset && box.left < thing.x + thing.width - inset
        && box.bottom > thing.y + inset && box.top < thing.y + thing.height - inset;
}

/** What a thing does to a sled that hits it: a bump trips it, anything else is a crash. */
export const sledOutcome = (kind: SledThingKind): 'stumble' | 'crash' => kind === 'bump' ? 'stumble' : 'crash';

/** The things the sled's box touches now, except those already done (`done`: a bump trips once a life). */
export function sledMeets<T extends SledThing> (box: SledBox, things: readonly T[], inset: number, done: (thing: T) => boolean = () => false): T[]
{
    return things.filter(t => !done(t) && sledHits(box, t, inset));
}
