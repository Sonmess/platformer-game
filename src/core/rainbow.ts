// The rainbow cat's trail (M18, 2026-12-20): where the rainbow behind the cat runs and how it fades. Phaser-free;
// unit-tested in tests/unit/rainbow.test.ts. src/systems/RainbowTrail.ts draws it in the platform levels.

/** A point the trail passes: the cat's back (game px) at a time (ms). */
export interface TrailPoint
{
    x: number;
    y: number;
    t: number;
}

/** Whether the cat leaves a trail now: running, or in the air. */
export function trailing (vx: number, onGround: boolean, minSpeed: number): boolean
{
    return !onGround || Math.abs(vx) > minSpeed;
}

/** The points of the trail, newest first; a point lives `lifeMs`. */
export class Trail
{
    readonly points: TrailPoint[] = [];

    constructor (private readonly lifeMs: number) {}

    /** The cat at `p`: a new point while it trails; then the old ones go. */
    step (p: TrailPoint, on: boolean): void
    {
        if (on) this.points.unshift(p);
        while (this.points.length > 0 && p.t - this.points[this.points.length - 1].t > this.lifeMs) this.points.pop();
    }

    clear (): void
    {
        this.points.length = 0;
    }
}

/** The 8-bit wave: every `stepPx` columns of the world the bands sit one pixel lower, then back up (0 or 1). */
export function bandOffset (x: number, stepPx: number): number
{
    return ((Math.floor(x / stepPx) % 2) + 2) % 2;
}

/** How opaque a piece of the trail is at `ageMs`: 1 when new, `1 - fade` when about to go. */
export function trailAlpha (ageMs: number, lifeMs: number, fade: number): number
{
    return 1 - fade * Math.min(1, Math.max(0, ageMs / lifeMs));
}
