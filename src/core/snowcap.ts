/**
 * A cap of snow on a spruce branch over the sled track (M16 step 6), without Phaser (unit-tested in
 * tests/unit/snowcap.test.ts). Like a stalactite: as the sled comes, the branch shakes and drops the snow straight down;
 * it lies on the track as a little pile a moment and then scatters. It is set off so a sled keeping its speed gets
 * there halfway through the pile's time (`triggers()`; a sled slowing a little or speeding up a little still meets the
 * pile or the falling lump): braking hard gets there after the pile is gone, a jump clears the pile. Being hit by
 * the falling snow or riding into the pile = a stumble. Everything follows one timeline from the start of the shake,
 * so it lands at the same moment at any frame rate. It hangs again when the cat respawns.
 */
export type SnowCapPhase = 'hanging' | 'shaking' | 'falling' | 'pile' | 'gone';

export interface SnowCapTuning
{
    SHAKE_MS: number;
    /** px/s² */
    FALL_GRAVITY: number;
    /** The falling lump and the pile it leaves (px), and how long the pile lies (ms). */
    LUMP: { WIDTH: number; HEIGHT: number };
    PILE: { WIDTH: number; HEIGHT: number; MS: number };
    /** px/s: a slower sled is reckoned at this speed, so a crawling one sets the cap off early and it lands well ahead. */
    MIN_SPEED: number;
}

export interface SnowBox { left: number; right: number; top: number; bottom: number }

export class SnowCap
{
    phase: SnowCapPhase = 'hanging';
    /** s since the shake began (0 while hanging). */
    t = 0;
    /** Hit the cat (it burst on it): gone at once. */
    private burst = false;

    /**
     * @param x where it hangs, sideways
     * @param y the bottom of the snow on the branch
     * @param fallPx down to the track below (or out of the level over a pit)
     */
    constructor (private readonly tuning: SnowCapTuning, readonly x: number, readonly y: number, readonly fallPx: number) {}

    /** s from the branch to the track. */
    get fallS (): number
    {
        return Math.sqrt(2 * this.fallPx / this.tuning.FALL_GRAVITY);
    }

    /** s from the shake's start until the snow lands. */
    get landsAfterS (): number
    {
        return this.tuning.SHAKE_MS / 1000 + this.fallS;
    }

    /** How far the snow has fallen (px). */
    get dropPx (): number
    {
        const f = this.t - this.tuning.SHAKE_MS / 1000;
        return f <= 0 ? 0 : Math.min(this.fallPx, this.tuning.FALL_GRAVITY * f * f / 2);
    }

    /** s from the shake's start until a sled that set it off is meant to get there: halfway through the pile's time. */
    get aimS (): number
    {
        return this.landsAfterS + this.tuning.PILE.MS / 2000;
    }

    /**
     * Does a sled whose front is at `front`, riding at `vx` (px/s) and gaining `ax` (px/s², coasting: the slope less the
     * friction), set it off now? It is still ahead of it, and going on so (reckoned at least MIN_SPEED fast) it would get
     * there `aimS` from now.
     */
    triggers (front: number, vx: number, ax = 0): boolean
    {
        const dist = this.x - front;
        return this.phase === 'hanging' && dist >= 0 && dist <= coastReach(Math.max(vx, this.tuning.MIN_SPEED), ax, this.aimS);
    }

    /** Sets it off (the branch starts shaking). */
    trigger (): void
    {
        if (this.phase === 'hanging') this.phase = 'shaking';
    }

    /** Advances its timeline; returns every phase entered (in order: a long frame may pass more than one). */
    update (dtS: number): SnowCapPhase[]
    {
        if (this.phase === 'hanging' || this.phase === 'gone') return [];
        this.t += dtS;
        if (this.burst) {                       // it burst on the cat: straight to gone (no pile)
            this.phase = 'gone';
            return ['gone'];
        }
        const out: SnowCapPhase[] = [];
        const T = this.tuning, shake = T.SHAKE_MS / 1000, land = this.landsAfterS;
        const want: SnowCapPhase = this.t < shake ? 'shaking' : this.t < land ? 'falling'
            : this.t < land + T.PILE.MS / 1000 ? 'pile' : 'gone';
        const order: SnowCapPhase[] = ['shaking', 'falling', 'pile', 'gone'];
        for (let i = order.indexOf(this.phase) + 1; i <= order.indexOf(want); i++) out.push(order[i]);
        this.phase = want;
        return out;
    }

    /** The snow that hits: the falling lump, or the pile on the track; null while it hangs, shakes or is gone. */
    box (): SnowBox | null
    {
        const T = this.tuning;
        if (this.phase === 'falling') {
            const bottom = this.y + this.dropPx;
            return { left: this.x - T.LUMP.WIDTH / 2, right: this.x + T.LUMP.WIDTH / 2, top: bottom - T.LUMP.HEIGHT, bottom };
        }
        if (this.phase === 'pile') {
            const ground = this.y + this.fallPx;
            return { left: this.x - T.PILE.WIDTH / 2, right: this.x + T.PILE.WIDTH / 2, top: ground - T.PILE.HEIGHT, bottom: ground };
        }
        return null;
    }

    /** Does the snow hit this box (the sled's)? */
    hits (b: SnowBox): boolean
    {
        const s = this.box();
        return s !== null && b.left < s.right && b.right > s.left && b.top < s.bottom && b.bottom > s.top;
    }

    /** It burst on the cat: gone (the next update says so). */
    burstOn (): void
    {
        if (this.phase === 'falling' || this.phase === 'pile') this.burst = true;
    }

    /** Hanging again (the cat respawned). */
    reset (): void
    {
        this.phase = 'hanging';
        this.t = 0;
        this.burst = false;
    }
}

/** px covered in `t` s starting at `v` px/s and gaining `a` px/s² (slowing down: never past a stop). */
export function coastReach (v: number, a: number, t: number): number
{
    const stopS = a < 0 ? v / -a : Infinity;
    const s = Math.min(t, stopS);
    return v * s + a * s * s / 2;
}
