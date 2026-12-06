import { hash01 } from './river';

/**
 * The living cave of the bear's run (M13 step 9): what decorates the tunnel and the bats in it. Pure and deterministic
 * (hashes of slot numbers, never random), so every run looks the same and it is unit-tested in Node. Positions as in
 * src/core/chase.ts: `x` across (0 = the middle), `z` along the tunnel, `h` up from the floor.
 */

export type DecorKind = 'stalagmite' | 'column' | 'drips' | 'rubble';

/**
 * How far the wall on `side` leans in at its top at `z` (0..max px): a new lean every `stepPx`, blended smoothly between
 * them, so neighbouring floor bands always meet.
 */
export function wallBulge (z: number, side: number, stepPx: number, max: number): number
{
    const u = z / stepPx, i = Math.floor(u), f = u - i, s = f * f * (3 - 2 * f);
    return max * (hash01(i, side, 21) * (1 - s) + hash01(i + 1, side, 21) * s);
}

/** Across from the middle, where a wall with that lean is at height `h` (straight up to `from` of `top`, then leaning in). */
export function wallAt (half: number, bulge: number, h: number, top: number, from: number): number
{
    return half - bulge * Math.max(0, (h / top - from) / (1 - from));
}

/**
 * The decoration of slot `k` on one side of the tunnel (`side` -1 / 1): what stands there and where along it, or null
 * (an empty slot, `share` of them are filled). `kinds` are picked by their weights. They stand on the wall line, never
 * in the middle of the tunnel, so they never look like something to dodge.
 */
export function caveDecor (k: number, side: number, every: number, share: number,
    kinds: readonly { kind: DecorKind; weight: number }[]): { kind: DecorKind; z: number } | null
{
    if (hash01(k, side, 31) >= share) return null;
    const total = kinds.reduce((sum, w) => sum + w.weight, 0);
    let pick = hash01(k, side, 33) * total;
    const kind = kinds.find(w => (pick -= w.weight) < 0)?.kind ?? kinds[kinds.length - 1].kind;
    return { kind, z: (k + 0.2 + hash01(k, side, 32) * 0.6) * every };
}

/** Crystals come in stretches of `stretchPx`: the share of crystal slots filled around `z` (dark stretches, bright ones). */
export function crystalShare (z: number, stretchPx: number, shares: readonly number[]): number
{
    return shares[Math.floor(hash01(Math.floor(z / stretchPx), 41) * shares.length)];
}

/** Which of `count` colours the crystal of slot `k` on `side` glows in, and how big it is (min..max of its scale). */
export function crystalLook (k: number, side: number, count: number, min: number, max: number): { hue: number; scale: number }
{
    return { hue: Math.floor(hash01(k, side, 43) * count), scale: min + (max - min) * hash01(k, side, 44) };
}

/**
 * A puddle on the floor in slot `k` (`share` of the slots), or null: where (its middle) and how wide. Puddles lie toward
 * the walls (`inset` px from one), so the middle of the floor stays clear.
 */
export function puddle (k: number, every: number, share: number, half: number, inset: number, width: { min: number; max: number }): { x: number; z: number; w: number } | null
{
    if (hash01(k, 51) >= share) return null;
    const w = width.min + (width.max - width.min) * hash01(k, 52);
    const side = hash01(k, 53) < 0.5 ? -1 : 1;
    return { x: side * (half - inset - w / 2), z: (k + 0.5) * every, w };
}

/**
 * A drop of water from the ceiling over slot `k` (`share` of the slots drip), every `periodMs` at its own offset: falling
 * (`fall` 0..1 of the way down, eased like a falling thing), then its ripple on the floor (`ripple` 0..1), or null between
 * drops. `x` across, `z` along.
 */
export function drop (k: number, every: number, share: number, half: number, timeMs: number,
    periodMs: number, fallMs: number, rippleMs: number): { x: number; z: number; fall: number | null; ripple: number | null } | null
{
    if (hash01(k, 61) >= share) return null;
    const t = (timeMs + hash01(k, 62) * periodMs) % periodMs;
    const x = (hash01(k, 63) * 2 - 1) * (half - 10), z = (k + hash01(k, 64)) * every;
    if (t < fallMs) return { x, z, fall: (t / fallMs) ** 2, ripple: null };
    if (t < fallMs + rippleMs) return { x, z, fall: null, ripple: (t - fallMs) / rippleMs };
    return null;
}

/** Where a bat hangs in slot `k` (`share` of the slots), or null: across (under the ceiling, not right at a wall) and along. */
export function batRoost (k: number, every: number, share: number, half: number): { x: number; z: number } | null
{
    if (hash01(k, 71) >= share) return null;
    return { x: (hash01(k, 72) * 2 - 1) * half * 0.7, z: (k + 0.3 + hash01(k, 73) * 0.4) * every };
}

/** Whether a flock of bats flies by when the cat passes slot `k` (`share` of the slots). */
export function flockAt (k: number, share: number): boolean
{
    return hash01(k, 83) < share;
}

export interface BatFlightConfig
{
    TRIGGER_PX: number;         // a hanging bat takes off when the cat is this far from passing under it
    SPEED: number;              // then it flies toward the eye this fast (px/s along; faster than the cat)
    DROP_PX: number;            // it drops this far below the ceiling as it lets go…
    DROP_S: number;             // … over this long
    SWERVE_PX_S: number;        // and swerves sideways this fast
    FLAP_HZ: number;            // wing beats a second (the frames take turns, the bat bobs)
    FLAP_PX: number;
    GONE_PX: number;            // gone once this far ahead of the cat (past the eye)
}

/** A bat of the cave: hanging from the ceiling until the cat comes, then off toward the eye, swerving, and gone. */
export class CaveBat
{
    phase: 'hanging' | 'flying' | 'gone' = 'hanging';
    x: number;
    z: number;
    h: number;
    private t = 0;

    constructor (readonly home: { x: number; z: number }, private readonly cfg: BatFlightConfig, private readonly ceiling: number,
        readonly swerve: number)
    {
        this.x = home.x;
        this.z = home.z;
        this.h = ceiling;
    }

    /** One frame; returns true when it takes off now. */
    update (dt: number, catZ: number): boolean
    {
        if (this.phase === 'hanging') return this.home.z - catZ <= this.cfg.TRIGGER_PX ? this.startle() : false;
        if (this.phase === 'gone') return false;
        const c = this.cfg;
        this.t += dt;
        this.z = this.home.z + c.SPEED * this.t;
        this.x = this.home.x + this.swerve * c.SWERVE_PX_S * this.t;
        this.h = this.ceiling - c.DROP_PX * Math.min(this.t / c.DROP_S, 1) + Math.sin(this.t * c.FLAP_HZ * Math.PI * 2) * c.FLAP_PX;
        if (this.z > catZ + c.GONE_PX) this.phase = 'gone';
        return false;
    }

    /** Off it goes (the cat came, or the bear roared). Returns true if it was still hanging. */
    startle (): boolean
    {
        if (this.phase !== 'hanging') return false;
        this.phase = 'flying';
        this.t = 0;
        return true;
    }

    /** Which flying frame (wings up 0 / down 1). */
    get wings (): number
    {
        return Math.floor(this.t * this.cfg.FLAP_HZ * 2) % 2;
    }
}

export interface FlockConfig
{
    SIZE: number;               // bats in it
    SPEED: number;              // px/s along, away from the eye (z going down)
    SPREAD_X: number;           // how far apart across and up
    SPREAD_H: number;
    HEIGHT: number;             // how high it flies
    TRAIL_PX: number;           // the last bat this far behind the first
    FLAP_HZ: number;
    GONE_PX: number;            // gone once this far behind the cat (up the tunnel, in the dark)
}

/** A flock flying up the tunnel away from the eye (over the cat and the bear): its bats' places, each beating its wings. */
export class BatFlock
{
    t = 0;
    readonly bats: { dx: number; dh: number; dz: number; beat: number }[];

    constructor (readonly startZ: number, readonly x: number, private readonly cfg: FlockConfig, seed: number)
    {
        this.bats = Array.from({ length: cfg.SIZE }, (_, i) => ({
            dx: (hash01(seed, i, 91) * 2 - 1) * cfg.SPREAD_X,
            dh: (hash01(seed, i, 92) * 2 - 1) * cfg.SPREAD_H,
            dz: i / Math.max(cfg.SIZE - 1, 1) * cfg.TRAIL_PX,
            beat: hash01(seed, i, 93)
        }));
    }

    update (dt: number): void
    {
        this.t += dt;
    }

    /** Where bat `i` is now, and its wings (0 / 1). */
    at (i: number): { x: number; z: number; h: number; wings: number }
    {
        const b = this.bats[i], c = this.cfg;
        return { x: this.x + b.dx, z: this.startZ - c.SPEED * this.t + b.dz, h: c.HEIGHT + b.dh, wings: Math.floor((this.t + b.beat) * c.FLAP_HZ * 2) % 2 };
    }

    /** Every bat is this far behind the cat (gone into the dark). */
    goneBehind (catZ: number): boolean
    {
        return this.startZ - this.cfg.SPEED * this.t + this.cfg.TRAIL_PX < catZ - this.cfg.GONE_PX;
    }
}
