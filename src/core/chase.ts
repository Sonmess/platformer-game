// The run from the bear (M13, ADR 0019): pure logic of the Chase scene, unit-tested. Positions in the tunnel as on the
// river (src/core/river.ts): `x` across (0 = the middle, + = the screen's right), `z` along it (px from the start; the cat
// runs toward bigger z), `h` up from the floor.
import { crashes, depthAtRow, hash01, project, type BoatBox, type ObstacleBox, type RiverView } from './river';
import type { Descent } from './descent';

/**
 * A thing in the tunnel: a checkpoint across the floor, a yarn ball, and the obstacles (M13 step 4) — a boulder (too tall
 * to jump: go round it), pebbles and a root (`width` across: a stumble, unless jumped), a crack across the whole tunnel
 * (jump it or fall in) and a stalactite (hangs at `x`, `z`; falls as the cat comes, its shadow first).
 */
export type ChaseThing =
    | { type: 'checkpoint'; z: number }
    | { type: 'yarn'; x: number; z: number }
    | { type: 'boulder'; x: number; z: number }
    | { type: 'pebbles'; x: number; z: number; width: number }
    | { type: 'root'; x: number; z: number; width: number; look?: RootLook; bats?: boolean }   // bats: sitting on it (rootBats.ts)
    | { type: 'crack'; z: number }
    | { type: 'stalactite'; x: number; z: number }
    // A feather (M13 step 11): `value` 1 / 5 / 10 as in every level; `h` = how high it floats (high ones need a jump).
    | { type: 'feather'; x: number; z: number; value: number; h?: number };

/** How a root looks (CHASE.ART.ROOT; 2026-12-18): gnarled arches out of the floor, or a mossy root with glowing mushrooms. */
export type RootLook = 'arches' | 'moss';

/** The obstacle kinds the cat trips on. */
export type TripKind = 'pebbles' | 'root' | 'bats';

/** A run's route (src/levels/<route>.json): how long the tunnel is and what lies in it, by distance. */
export interface ChaseRoute
{
    length: number;
    things: ChaseThing[];
    /** Where the floor breaks into the chute and where the ceiling caves in (M13 step 12, src/core/descent.ts). */
    descent?: Descent;
}

/** The farthest checkpoint at or before `z` (its distance), or null before the first. */
export function lastCheckpoint (things: readonly ChaseThing[], z: number): number | null
{
    let best: number | null = null;
    for (const t of things) if (t.type === 'checkpoint' && t.z <= z && (best === null || t.z > best)) best = t.z;
    return best;
}

/** Sizes of the obstacles that stand on the floor (px at scale 1): `DEPTH` along the tunnel, `HEIGHT` up. */
export interface ObstacleSizes
{
    BOULDER: { WIDTH: number; DEPTH: number; HEIGHT: number };
    PEBBLES: { DEPTH: number; HEIGHT: number };
    ROOT: { DEPTH: number; HEIGHT: number };
}

/** The box a boulder, pebbles or a root fills (the river's ObstacleBox: `crashes()` tests it), else null. */
export function chaseObstacle (t: ChaseThing, sizes: ObstacleSizes): ObstacleBox | null
{
    if (t.type === 'boulder') return { x: t.x, z: t.z, width: sizes.BOULDER.WIDTH, depth: sizes.BOULDER.DEPTH, height: sizes.BOULDER.HEIGHT };
    if (t.type === 'pebbles') return { x: t.x, z: t.z, width: t.width, depth: sizes.PEBBLES.DEPTH, height: sizes.PEBBLES.HEIGHT };
    if (t.type === 'root') return { x: t.x, z: t.z, width: t.width, depth: sizes.ROOT.DEPTH, height: sizes.ROOT.HEIGHT };
    return null;
}

/** The cat's box in the tunnel (as the boat's on the river: `length` along, `height` = how high it has jumped). */
export type CatBox = BoatBox;

/** Does the cat run into it? Overlap across and along, unless the jump carries it above the obstacle's top. */
export const hits = (cat: CatBox, o: ObstacleBox): boolean => crashes(cat, o);

/** Is the cat over a crack with its feet on nothing? Its middle within the crack (`depth` along), not in the air. */
export function overCrack (cat: { z: number; height: number }, crackZ: number, depth: number): boolean
{
    return cat.height <= 0 && Math.abs(cat.z - crackZ) < depth / 2;
}

/** How long something takes to fall `px` from rest with `gravity` (px/s²), never faster than `maxSpeed` (px/s), s. */
export function fallTimeS (px: number, gravity: number, maxSpeed: number): number
{
    const toTop = maxSpeed / gravity, topPx = gravity * toTop * toTop / 2;
    return px <= topPx ? Math.sqrt(2 * px / gravity) : toTop + (px - topPx) / maxSpeed;
}

/**
 * How far ahead of the cat a stalactite starts shaking so that it lands just as a cat running at `speed` gets there:
 * the shake, then the fall from the ceiling.
 */
export function stalactiteTrigger (speed: number, shakeMs: number, fallS: number): number
{
    return speed * (shakeMs / 1000 + fallS);
}

/** Does a stalactite at (x, z), `size` across and along, hit the cat's box? (Height is checked by the caller.) */
export function under (cat: CatBox, x: number, z: number, size: number): boolean
{
    return Math.abs(cat.x - x) < (cat.width + size) / 2 && Math.abs(cat.z - z) < (cat.length + size) / 2;
}

/**
 * Whether the cat (its box, `catHeight` tall) picks up a feather floating at (x, z, h): close enough across and along,
 * and its body reaches the feather's height (a high feather only in a jump).
 */
export function featherReach (cat: CatBox, catHeight: number, x: number, z: number, h: number, size: { WIDTH: number; DEPTH: number; HEIGHT: number }): boolean
{
    return Math.abs(cat.x - x) < (cat.width + size.WIDTH) / 2 && Math.abs(cat.z - z) < (cat.length + size.DEPTH) / 2
        && cat.height < h + size.HEIGHT && cat.height + catHeight > h;
}

/** How far the run has come, 0..1 (the goal at 1). */
export const runProgress = (z: number, length: number): number => Math.min(Math.max(z / length, 0), 1);

/**
 * The view: the eye is `camDist` ahead of the cat and looks back up the tunnel. The cat's feet show at `catY`, the
 * tunnel vanishes at `horizonY` far behind it, and the tunnel's middle at `centerX`.
 */
export interface ChaseView
{
    centerX: number;
    horizonY: number;
    catY: number;
    camDist: number;
}

// The river's projection looks forward along +z; the run's looks back, so it is the same with the distances mirrored.
const riverView = (v: ChaseView): RiverView => ({ centerX: v.centerX, horizonY: v.horizonY, boatY: v.catY, camDist: v.camDist });

/**
 * Where a point of the tunnel shows on screen while the cat is at `catZ`, and how big things are there: 1 at the cat,
 * smaller behind it (up toward the vanishing point), bigger ahead of it (down toward the eye). Null at or behind the eye.
 */
export function chaseProject (x: number, z: number, h: number, catZ: number, view: ChaseView): { x: number; y: number; scale: number } | null
{
    return project(x, -z, h, -catZ, riverView(view));
}

/** How far ahead of the cat the floor shows at screen row `y` (below the cat; rows above it are behind, negative). */
export function aheadAtRow (y: number, view: ChaseView): number
{
    return -depthAtRow(y, riverView(view));
}

/**
 * The eye's distance from the cat such that the floor at screen row `bottomY` lies `speed` × `reactionS` ahead of it:
 * whatever the cat runs at shows at the screen's bottom edge that long before it gets there.
 */
export function camDistFor (speed: number, reactionS: number, horizonY: number, catY: number, bottomY: number): number
{
    const ahead = speed * reactionS;
    const bottomScale = (bottomY - horizonY) / (catY - horizonY);
    return ahead / (1 - 1 / bottomScale);
}

/** A colour (0xRRGGBB) darkened toward black: `keep` 1 = as it is, 0 = black. */
export function shade (color: number, keep: number): number
{
    const k = Math.min(Math.max(keep, 0), 1);
    const r = Math.round(((color >> 16) & 0xff) * k), g = Math.round(((color >> 8) & 0xff) * k), b = Math.round((color & 0xff) * k);
    return (r << 16) | (g << 8) | b;
}

/** How much of its colour a band keeps at `behind` px behind the cat: all of it at the cat and ahead, `fog` at `far`. */
export function fogKeep (behind: number, far: number, fog: number): number
{
    const t = Math.min(Math.max(behind / far, 0), 1);
    return 1 - (1 - fog) * t;
}

/** A colour (0xRRGGBB) mixed toward another: `t` 0 = the first, 1 = the second. */
export function mix (a: number, b: number, t: number): number
{
    const k = Math.min(Math.max(t, 0), 1);
    const ch = (s: number) => Math.round(((a >> s) & 0xff) + (((b >> s) & 0xff) - ((a >> s) & 0xff)) * k);
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** How much moonlight from the cave mouth there is, 0..1: none until `from` of the run, all of it at the end. */
export function moonLight (progress: number, from: number): number
{
    return Math.min(Math.max((progress - from) / (1 - from), 0), 1);
}

/** Where the crystal of wall slot `k` on `side` (-1 left, 1 right) stands along the tunnel, or null for an empty slot. The same every run. */
export function wallCrystal (k: number, side: number, every: number, share: number): number | null
{
    if (hash01(k, side, 7) >= share) return null;
    return (k + hash01(k, side, 11) * 0.6) * every;
}
