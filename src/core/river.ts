// The boat ride (M6): pure maths, no Phaser, unit-tested. Positions on the river: `x` across (0 = the middle, px at the
// boat's distance), `z` along it (px from the start), `h` up from the water.

/** How the river is seen: the horizon, where the boat sits on screen, and how far the eye is behind it. */
export interface RiverView
{
    centerX: number;        // screen x of the river's middle
    horizonY: number;       // screen y where the river vanishes
    boatY: number;          // screen y of the boat's waterline
    camDist: number;        // px from the eye to the boat along the river
}

/**
 * Where a point of the river shows on screen while the boat is at `boatZ`, and how big things are there (1 at the
 * boat; smaller ahead, larger behind it). Null when the point is at or behind the eye.
 */
export function project (x: number, z: number, h: number, boatZ: number, view: RiverView): { x: number; y: number; scale: number } | null
{
    const depth = z - boatZ + view.camDist;
    if (depth <= 0) return null;
    const scale = view.camDist / depth;
    return {
        x: view.centerX + x * scale,
        y: view.horizonY + (view.boatY - view.horizonY) * scale - h * scale,
        scale
    };
}

/** The distance along the river (relative to the boat) shown at screen row `y` (below the horizon). */
export function depthAtRow (y: number, view: RiverView): number
{
    const scale = (y - view.horizonY) / (view.boatY - view.horizonY);
    return view.camDist / scale - view.camDist;
}

/** Steering across: speed eases toward `dir` × max (accelerating or slowing down); px/s. */
export function steer (vx: number, dir: number, dtS: number, feel: { MAX_SPEED: number; ACCEL_TIME: number; DECEL_TIME: number }): number
{
    const target = dir * feel.MAX_SPEED;
    // Turning against the current motion counts as slowing down first (it feels heavy but not sluggish).
    const slowing = dir === 0 || Math.sign(target) !== Math.sign(vx) && vx !== 0;
    const rate = feel.MAX_SPEED / (slowing ? feel.DECEL_TIME : feel.ACCEL_TIME);
    const step = rate * dtS;
    return vx < target ? Math.min(target, vx + step) : Math.max(target, vx - step);
}

/** Keeps the boat on the water: x clamped so its hull stays inside the river; speed stops at a bank. */
export function keepOnRiver (x: number, vx: number, riverWidth: number, boatWidth: number): { x: number; vx: number }
{
    const limit = (riverWidth - boatWidth) / 2;
    if (x > limit) return { x: limit, vx: Math.min(0, vx) };
    if (x < -limit) return { x: -limit, vx: Math.max(0, vx) };
    return { x, vx };
}

/**
 * The boat's hop (over a log): a jump of `HEIGHT_PX` that peaks after `TIME_TO_APEX`, falling `FALL_MULT`× heavier.
 * Physics derived from the designer values like the cat's jump.
 */
export class Hop
{
    height = 0;
    private vy = 0;
    private readonly gravity: number;
    private readonly launch: number;

    constructor (private readonly feel: { HEIGHT_PX: number; TIME_TO_APEX: number; FALL_MULT: number })
    {
        this.gravity = 2 * feel.HEIGHT_PX / (feel.TIME_TO_APEX ** 2);
        this.launch = this.gravity * feel.TIME_TO_APEX;
    }

    get airborne (): boolean
    {
        return this.height > 0 || this.vy > 0;
    }

    /** Starts a hop; false while one is already in the air. */
    start (): boolean
    {
        if (this.airborne) return false;
        this.vy = this.launch;
        return true;
    }

    /** Advances the hop; returns true on the step it lands back on the water. */
    step (dtS: number): boolean
    {
        if (!this.airborne) return false;
        const g = this.vy > 0 ? this.gravity : this.gravity * this.feel.FALL_MULT;
        this.vy -= g * dtS;
        this.height += this.vy * dtS;
        if (this.height > 0) return false;
        this.height = 0;
        this.vy = 0;
        return true;
    }

    reset (): void
    {
        this.height = 0;
        this.vy = 0;
    }
}

/**
 * Things on the river: rocks (steer around), floating logs (around or hop over), buoys with a lantern (checkpoints) and
 * feathers floating on the water (`value` 1 / 5 / 10 points).
 */
export type RiverThing =
    | { type: 'rock'; x: number; z: number }
    | { type: 'log'; x: number; z: number; width: number }
    | { type: 'buoy'; x: number; z: number }
    | { type: 'feather'; x: number; z: number; value: number }
    | { type: 'beaver'; x: number; z: number; span?: number }
    // An animal on the bank (decoration): `side` -1 left / 1 right; it comes out of the forest as the boat nears `z`.
    | { type: 'shore'; x: number; z: number; animal: 'hedgehog' | 'beaver' | 'deer'; side: -1 | 1 }
    // An owl on a stump by the water (decoration): it watches the boat go by and hoots once.
    | { type: 'owl'; x: number; z: number; side: -1 | 1 }
    // A yarn ball floating on the water: the cat puffs up (a crash then only shrinks it).
    | { type: 'yarn'; x: number; z: number }
    // A current: from `z` for `length` px the water pushes sideways (`dir` 1 = right); across all of the river.
    | { type: 'current'; x: number; z: number; length: number; dir: 1 | -1 }
    // A whirlpool: pulls the boat across toward its middle within `radius`; its eye sinks the boat (a crash).
    | { type: 'whirlpool'; x: number; z: number; radius?: number };

/** A waterfall across the river at `z`: the water beyond it is `drop` px lower, and the boat drifts faster there. */
export interface Falls
{
    z: number;
    drop: number;
}

/** A route of the boat ride (src/levels/levelN.json): how far it goes before the landing, what is on the water, and an
 *  optional waterfall. */
export interface RiverRoute
{
    length: number;
    things: RiverThing[];
    falls?: Falls;
}

/**
 * The start of the ride: how much of its speed the boat has `ms` after the level began. Moored (0) for `wait`, then
 * gathering speed smoothly to 1 over `ease`.
 */
export function castOffFactor (ms: number, wait: number, ease: number): number
{
    if (ms <= wait) return 0;
    const t = Math.min(1, (ms - wait) / ease);
    return t * t * (3 - 2 * t);
}

/** The water's height at distance `z` (0 above the waterfall, -drop below it). */
export function waterLevel (z: number, falls: Falls | undefined): number
{
    return falls && z >= falls.z ? -falls.drop : 0;
}

/** How fast the boat drifts at distance `z`: faster below the waterfall. */
export function driftSpeed (z: number, falls: Falls | undefined, speed: number, below: number): number
{
    return falls && z >= falls.z ? speed * below : speed;
}

/**
 * The boat going over the waterfall: it falls `drop` px in `fallMs` (constant gravity, derived), from level 0 to -drop.
 */
export class Plunge
{
    level = 0;
    active = false;
    private vy = 0;
    private drop = 0;
    private gravity = 0;

    constructor (private readonly fallMs: number) {}

    start (drop: number): void
    {
        const t = this.fallMs / 1000;
        this.drop = drop;
        this.gravity = 2 * drop / (t * t);
        this.level = 0;
        this.vy = 0;
        this.active = true;
    }

    /** Advances the fall; returns true on the step it lands on the lower water. */
    step (dtS: number): boolean
    {
        if (!this.active) return false;
        this.vy += this.gravity * dtS;
        this.level -= this.vy * dtS;
        if (this.level > -this.drop) return false;
        this.level = -this.drop;
        this.active = false;
        return true;
    }

    reset (): void
    {
        this.active = false;
        this.level = 0;
        this.vy = 0;
    }
}

/** The boat's hitbox: centre across (x) and along (z), size, and how high it is off the water (hop). */
export interface BoatBox { x: number; z: number; width: number; length: number; height: number }

/** An obstacle's box: centre across and along, size, and how tall it stands out of the water. */
export interface ObstacleBox { x: number; z: number; width: number; depth: number; height: number }

/** The obstacle box of a rock or log (sizes from `RIVER.ROCK` / `RIVER.LOG`); null for things the boat passes through. */
export function obstacleBox (t: RiverThing, sizes: { ROCK: { WIDTH: number; DEPTH: number; HEIGHT: number }; LOG: { DEPTH: number; HEIGHT: number } }): ObstacleBox | null
{
    if (t.type === 'rock') return { x: t.x, z: t.z, width: sizes.ROCK.WIDTH, depth: sizes.ROCK.DEPTH, height: sizes.ROCK.HEIGHT };
    if (t.type === 'log') return { x: t.x, z: t.z, width: t.width, depth: sizes.LOG.DEPTH, height: sizes.LOG.HEIGHT };
    return null;
}

/** Does the boat hit the obstacle? Overlap across and along, unless the hop carries it above the obstacle's top. */
export function crashes (boat: BoatBox, o: ObstacleBox): boolean
{
    if (boat.height >= o.height) return false;
    return Math.abs(boat.x - o.x) < (boat.width + o.width) / 2 && Math.abs(boat.z - o.z) < (boat.length + o.depth) / 2;
}

/** Does the boat reach something small floating on the water (a feather)? Overlap across and along, at any hop height. */
export function reaches (boat: BoatBox, x: number, z: number, size: { WIDTH: number; DEPTH: number }): boolean
{
    return Math.abs(boat.x - x) < (boat.width + size.WIDTH) / 2 && Math.abs(boat.z - z) < (boat.length + size.DEPTH) / 2;
}

/**
 * How fast the water pushes the boat across where it is (px/s, + = right): currents it is in, and whirlpools it is near
 * (stronger toward the eye). Nothing while it is in the air.
 */
export function waterPush (boat: { x: number; z: number; height: number }, things: readonly RiverThing[], feel: { CURRENT: number; WHIRL_PULL: number; WHIRL_RADIUS: number }): number
{
    if (boat.height > 0) return 0;
    let push = 0;
    for (const t of things) {
        if (t.type === 'current' && boat.z >= t.z && boat.z < t.z + t.length) push += t.dir * feel.CURRENT;
        if (t.type === 'whirlpool') {
            const r = t.radius ?? feel.WHIRL_RADIUS, dx = t.x - boat.x, d = Math.hypot(dx, t.z - boat.z);
            if (d < r && dx !== 0) push += Math.sign(dx) * feel.WHIRL_PULL * (1 - d / r * 0.6);
        }
    }
    return push;
}

/** Is the boat in a whirlpool's eye (it gets sucked under)? Not while it is in the air. */
export function inWhirlEye (boat: { x: number; z: number; height: number }, things: readonly RiverThing[], eye: number): boolean
{
    if (boat.height > 0) return false;
    return things.some(t => t.type === 'whirlpool' && Math.hypot(t.x - boat.x, t.z - boat.z) < eye);
}

/** The last buoy the boat has passed at distance `z` (its distance), or null before the first one. */
export function lastBuoy (things: readonly RiverThing[], z: number): number | null
{
    let best: number | null = null;
    for (const t of things) if (t.type === 'buoy' && t.z <= z && (best === null || t.z > best)) best = t.z;
    return best;
}

/**
 * The scale pixel art is drawn at for a perspective scale: below 1 snapped to 1/steps (never below `min`), above 1 to
 * halves, so the pixels stay nearly square and do not shimmer from frame to frame.
 */
export function pixelScale (scale: number, steps: number, min: number): number
{
    if (scale >= 1) return Math.round(scale * 2) / 2;
    return Math.max(min, Math.round(scale * steps) / steps);
}

/**
 * The tree at slot `k` of forest row `row` on `side`: which kind, how far from the water's edge, or null where the row
 * leaves a gap. The same every ride.
 */
export function forestTree<K extends { share: number; near: number; far: number }> (k: number, side: number, row: number,
    def: { offset: number; jitter: number; skip: number }, kinds: readonly K[]): { kind: K; offset: number } | null
{
    if (hash01(k, side, row, 11) < def.skip) return null;
    const { kind } = bankDecor(k * 7 + row, side, kinds);
    return { kind, offset: def.offset + (hash01(k, side, row, 12) * 2 - 1) * def.jitter };
}

/**
 * Which way an owl on the `side` bank looks, with the boat `ahead` px before it (negative = passed): straight at the boat
 * while it is far, its head turned toward the river as the boat goes by, ahead again once it has passed.
 */
export function owlLook (ahead: number, side: number, near: number, behind: number): 'front' | 'left' | 'right'
{
    if (ahead > near || ahead < -behind) return 'front';
    return side < 0 ? 'right' : 'left';
}

/** A number in [0, 1) from integers, the same every time (bank decoration). */
export function hash01 (...n: number[]): number
{
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
}

/**
 * The decoration at bank slot `k` on `side` (-1 left, 1 right): which kind (by share) and how far from the water's edge.
 */
export function bankDecor<K extends { share: number; near: number; far: number }> (k: number, side: number, kinds: readonly K[]): { kind: K; offset: number }
{
    const pick = hash01(k, side, 1);
    let acc = 0, kind = kinds[kinds.length - 1];
    for (const c of kinds) { acc += c.share; if (pick < acc) { kind = c; break; } }
    return { kind, offset: kind.near + hash01(k, side, 2) * (kind.far - kind.near) };
}
