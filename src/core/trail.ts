/**
 * The sled's track in the snow (M16 step 8): points along the runners, at least `spacing` px apart, the oldest dropped
 * past `max`; a gap (`lift()`: the sled took off; or a point farther than `maxStep` from the last: a respawn, a teleport)
 * starts a new stretch so no line spans the air. Pure; drawn
 * by src/systems/SledFx.ts.
 */
export interface TrailPoint { x: number; y: number; gap: boolean }

export class Trail
{
    readonly points: TrailPoint[] = [];
    private lifted = true;

    constructor (private readonly spacing: number, private readonly max: number, private readonly maxStep: number) {}

    /** The runners are at (x, y) on the ground: a point when far enough from the last. */
    add (x: number, y: number): void
    {
        const last = this.points[this.points.length - 1];
        const d = last ? Math.hypot(x - last.x, y - last.y) : Infinity;
        if (!this.lifted && d < this.spacing) return;
        this.points.push({ x, y, gap: this.lifted || d > this.maxStep });
        this.lifted = false;
        if (this.points.length > this.max) this.points.shift();
    }

    /** Off the ground: the next point starts a new stretch. */
    lift (): void
    {
        this.lifted = true;
    }

    clear (): void
    {
        this.points.length = 0;
        this.lifted = true;
    }
}
