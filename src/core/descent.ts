/**
 * The bear's run goes faster as it goes deeper (M13 step 12): after the first third the floor breaks into a steep wet
 * chute (the slide into the depths), after the second third the ceiling caves in behind the cat. Pure, so it can be
 * unit-tested and the route generator (tools/bear-route.mjs, which keeps a copy of these formulas) can lay the route out
 * in time rather than in px.
 *
 * Positions as in src/core/chase.ts: `z` along the tunnel. The speed is a function of where the cat is, so a cat caught
 * after the slide that comes back at a checkpoint before it runs slowly again until it slides down again.
 */

/** Where the route's slide and cave-in are (the route's `descent`, px along the tunnel). */
export interface Descent
{
    slide: number;
    collapse: number;
}

/** How the descent feels (CHASE.DESCENT). */
export interface DescentFeel
{
    /** The chute: LENGTH_PX along, DROP_PX down; at its bottom the cat goes PEAK px/s. */
    SLIDE: { LENGTH_PX: number; DROP_PX: number; PEAK: number };
    /** From the chute's bottom the speed eases from PEAK to MID over RUNOUT_PX; the floor sinks SLOPE px per px until the cave-in. */
    RUNOUT_PX: number;
    MID: number;
    SLOPE: number;
    /** From the cave-in the speed eases from MID to FAST over RAMP_PX. */
    RAMP_PX: number;
    FAST: number;
}

/** 0 → 1 with a gentle start and end. */
const ease = (t: number): number => { const u = Math.min(Math.max(t, 0), 1); return u * u * (3 - 2 * u); };

/** Where the chute ends (its bottom). */
export function chuteEnd (d: Descent, f: DescentFeel): number
{
    return d.slide + f.SLIDE.LENGTH_PX;
}

/** Whether `z` is on the chute (the cat slides there and cannot jump). */
export function inChute (z: number, d: Descent | undefined, f: DescentFeel): boolean
{
    return !!d && z >= d.slide && z < chuteEnd(d, f);
}

/**
 * How fast the cat runs at `z` (px/s): `base` before the slide; down the chute it gathers speed as if falling (v² grows
 * with the drop) up to PEAK; then it eases to MID; from the cave-in it eases on to FAST. No descent: `base` everywhere.
 */
export function speedAt (z: number, base: number, d: Descent | undefined, f: DescentFeel): number
{
    if (!d || z < d.slide) return base;
    const S = f.SLIDE, bottom = chuteEnd(d, f);
    if (z < bottom) return Math.sqrt(base * base + (S.PEAK * S.PEAK - base * base) * ease((z - d.slide) / S.LENGTH_PX));
    if (z < d.collapse) return S.PEAK + (f.MID - S.PEAK) * ease((z - bottom) / f.RUNOUT_PX);
    return f.MID + (f.FAST - f.MID) * ease((z - d.collapse) / f.RAMP_PX);
}

/** How high the floor is at `z` (0 before the slide, below 0 after): down the chute, then sinking gently until the cave-in. */
export function floorAt (z: number, d: Descent | undefined, f: DescentFeel): number
{
    if (!d || z < d.slide) return 0;
    const S = f.SLIDE, bottom = chuteEnd(d, f);
    if (z < bottom) return -S.DROP_PX * ease((z - d.slide) / S.LENGTH_PX);
    return -S.DROP_PX - f.SLOPE * (Math.min(z, d.collapse) - bottom);
}

/**
 * How much higher than usual the ceiling is above the floor at `z`: down the chute it stays where it was at the top (the
 * chute is a tall hall; the view hovering in front of the cat never ends up above the ceiling), past the bottom it comes
 * down to the usual height over RUNOUT_PX.
 */
export function headroomAt (z: number, d: Descent | undefined, f: DescentFeel): number
{
    if (!d || z < d.slide) return 0;
    const bottom = chuteEnd(d, f);
    if (z < bottom) return -floorAt(z, d, f);
    return f.SLIDE.DROP_PX * (1 - ease((z - bottom) / f.RUNOUT_PX));
}

/** Seconds a cat running at the profile's speed (never stumbling) needs from z `from` to z `to`. */
export function travelS (from: number, to: number, base: number, d: Descent | undefined, f: DescentFeel, stepPx = 2): number
{
    let s = 0;
    for (let z = from; z < to; z += stepPx) {
        const dz = Math.min(stepPx, to - z);
        s += dz / speedAt(z + dz / 2, base, d, f);
    }
    return s;
}

// ── The cave-in's falling rocks (looks only) ────────────────────────────────────────────────────────────────────────

/** How the rocks fall (CHASE.DESCENT.ROCKS). */
export interface RockFeel
{
    /** At the cave-in BURST rocks come down at once (each after up to BURST_MS) over the BURST_PX behind the cat. */
    BURST: number;
    BURST_PX: number;
    BURST_MS: number;
    /** Afterwards one rock in a slot of EVERY px (SHARE of the slots) falls once the cat is BEHIND_MIN..BEHIND_MAX past it. */
    EVERY: number;
    SHARE: number;
    BEHIND_MIN: number;
    BEHIND_MAX: number;
    /** No rock falls in the last STOP_PX of the route (the end is calm). */
    STOP_PX: number;
    /** How far across they fall (share of half the tunnel), how big (× the art), how fast (px/s²), the dust's life. */
    SPREAD: number;
    SIZE_MIN: number;
    SIZE_MAX: number;
    GRAVITY: number;
    DUST_MS: number;
}

/** A rock of the cave-in: where it falls, how big it is, when (the cat's z that sets it off, then a delay). */
export interface Rock
{
    x: number;
    z: number;
    size: number;
    trigger: number;
    delayMs: number;
}

/** A fixed hash of integers to [0, 1) (the same rocks every run). */
function hash (...n: number[]): number
{
    let h = 2166136261;
    for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
}

/**
 * Every rock of the cave-in at `collapse` on a route ending at `end`, in the order they fall (by trigger): the burst
 * behind the cat as the ceiling gives way, then single rocks behind it all the way until near the end.
 */
export function rocksOf (collapse: number, end: number, half: number, f: RockFeel): Rock[]
{
    const rocks: Rock[] = [];
    const across = (k: number, salt: number) => (hash(k, salt) * 2 - 1) * half * f.SPREAD;
    const size = (k: number, salt: number) => f.SIZE_MIN + (f.SIZE_MAX - f.SIZE_MIN) * hash(k, salt);
    for (let i = 0; i < f.BURST; i++) {
        rocks.push({ x: across(i, 11), z: collapse - f.BURST_PX * (i + hash(i, 12)) / f.BURST, size: size(i, 13), trigger: collapse, delayMs: hash(i, 14) * f.BURST_MS });
    }
    for (let k = 0; collapse + k * f.EVERY < end; k++) {
        if (hash(k, 21) >= f.SHARE) continue;
        const z = collapse + (k + hash(k, 22)) * f.EVERY, trigger = z + f.BEHIND_MIN + (f.BEHIND_MAX - f.BEHIND_MIN) * hash(k, 23);
        if (trigger > end - f.STOP_PX) break;
        rocks.push({ x: across(k, 24), z, size: size(k, 25), trigger, delayMs: 0 });
    }
    return rocks.sort((a, b) => a.trigger - b.trigger);
}

/**
 * A rock `elapsedMs` after it was set off (its delay counts first): `h` = how high its bottom is while it falls from the
 * ceiling (`ceilingPx`), then `dust` = 0 → 1 through the dust it raises on landing; `done` after that. `landed` = it hit
 * the floor between `elapsedMs - deltaMs` and `elapsedMs`.
 */
export function rockFall (elapsedMs: number, deltaMs: number, rock: Rock, ceilingPx: number, f: RockFeel): { h: number | null; dust: number | null; done: boolean; landed: boolean }
{
    const fallMs = Math.sqrt(2 * ceilingPx / f.GRAVITY) * 1000;
    const t = elapsedMs - rock.delayMs, before = t - deltaMs;
    const landed = before < fallMs && t >= fallMs;
    if (t < 0) return { h: null, dust: null, done: false, landed };
    if (t < fallMs) return { h: ceilingPx - f.GRAVITY * (t / 1000) ** 2 / 2, dust: null, done: false, landed };
    const dust = (t - fallMs) / f.DUST_MS;
    return dust < 1 ? { h: null, dust, done: false, landed } : { h: null, dust: null, done: true, landed };
}
