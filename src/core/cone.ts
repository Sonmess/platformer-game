/**
 * A pine cone the owl boss drops (the throw, 2026-12-20): pure, no Phaser. It falls from the owl's talons with gravity and
 * breaks on the first ground under it (Game finds it). While it
 * falls its shadow grows on that ground: wider and darker the nearer it is. It hurts the cat only while falling.
 */
export interface ConeTuning
{
    GRAVITY: number;            // px/s²
    WIDTH: number;              // its box (hurts the cat)
    HEIGHT: number;
    SHADOW: { MIN_W: number; MAX_W: number; MIN_ALPHA: number; MAX_ALPHA: number };
}

export interface Box { x: number; y: number; width: number; height: number }

export class FallingCone
{
    x: number;
    /** Its centre. */
    y: number;
    vy = 0;
    landed = false;
    private prevY: number;
    private readonly fromY: number;

    /** `ground`: the top of the ground under x, where it lands. */
    constructor (private readonly t: ConeTuning, from: { x: number; y: number }, readonly ground: number)
    {
        this.x = from.x;
        this.y = this.prevY = this.fromY = from.y;
    }

    /** 0 when let go … 1 on the ground. */
    get progress (): number
    {
        const span = this.ground - this.t.HEIGHT / 2 - this.fromY;
        return span <= 0 ? 1 : Math.max(0, Math.min(1, (this.y - this.fromY) / span));
    }

    /** Its shadow on the ground: grows and darkens as it falls. */
    get shadow (): { width: number; alpha: number }
    {
        const S = this.t.SHADOW, k = this.progress;
        return { width: S.MIN_W + (S.MAX_W - S.MIN_W) * k, alpha: S.MIN_ALPHA + (S.MAX_ALPHA - S.MIN_ALPHA) * k };
    }

    /** Time left until it lands (0 once down): the test API, so a bot can tell where it is safe to run. */
    get landsInMs (): number
    {
        if (this.landed) return 0;
        const d = Math.max(0, this.ground - this.t.HEIGHT / 2 - this.y), g = this.t.GRAVITY;
        return (-this.vy + Math.sqrt(this.vy * this.vy + 2 * g * d)) / g * 1000;
    }

    /** Falls; returns true on the step it lands. */
    update (deltaMs: number): boolean
    {
        if (this.landed) { this.prevY = this.y; return false; }
        const s = deltaMs / 1000;
        this.prevY = this.y;
        this.vy += this.t.GRAVITY * s;
        this.y += this.vy * s;
        const rest = this.ground - this.t.HEIGHT / 2;
        if (this.y >= rest) {
            this.y = rest;
            this.landed = true;
            return true;
        }
        return false;
    }

    /** Did it fall through the box since the last step (swept, so a fast cone never skips the cat)? */
    hits (box: Box): boolean
    {
        if (this.landed && this.prevY === this.y) return false;
        const W = this.t.WIDTH / 2, H = this.t.HEIGHT / 2;
        const top = Math.min(this.prevY, this.y) - H, bottom = Math.max(this.prevY, this.y) + H;
        return this.x + W > box.x && this.x - W < box.x + box.width && bottom > box.y && top < box.y + box.height;
    }

    /** How long a cone takes to fall `heightPx` (unit tests, tuning). */
    static fallMs (heightPx: number, gravity: number): number
    {
        return Math.sqrt(2 * heightPx / gravity) * 1000;
    }
}
