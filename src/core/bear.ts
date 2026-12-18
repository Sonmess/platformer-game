// The bear behind the running cat (M13 step 3, ADR 0019): pure, unit-tested in tests/unit/bear.test.ts.
// The bear runs at the cat's own speed `gap` px behind it. A stumble slows the cat for a moment, so the gap shrinks; the
// cat then draws away again only slowly. Once the gap is down to CATCH_PX the bear has it: how many stumbles in a row
// that takes is the difficulty's (2026-12-18: easy 3, normal 2, hard 1; see stumbleLoss()), "in a row" meaning with
// less than FORGIVE_S / 2 of clean running between them all. Now and then the bear lunges with a roar: that only looks
// closer (the drawing), it never catches by itself. Lunges come on a fixed rhythm, so every run of the level is the same.

export interface BearFeel
{
    GAP_PX: number;             // how far behind the cat it runs when nothing goes wrong
    CATCH_PX: number;           // the gap at which it has the cat
    CLOSE_PX: number;           // closer than this it is "close" (louder, more tension)
    FORGIVE_S: number;          // clean running that wins back one stumble's ground (the cat draws away this slowly)
    CLOSE_IN_PX_S: number;      // how fast the bear catches up again from farther back (after a checkpoint)
    STUMBLE_MS: number;         // how long a stumble slows the cat (and the bear gains)
    STUMBLE_KEEP: number;       // the share of its speed the cat keeps while stumbling
    LUNGE: { EVERY_MS: number; JITTER: number; MS: number; PX: number };
}

/**
 * The ground one stumble gives the bear when `toCatch` stumbles are a catch: (GAP_PX − CATCH_PX) / (toCatch − ½), so
 * toCatch − 1 quick stumbles leave the bear half a stumble short and toCatch ones reach the cat with half a stumble to
 * spare, which the cat wins back in FORGIVE_S / 2 of clean running (the same time on every difficulty).
 */
export function stumbleLoss (feel: BearFeel, toCatch: number): number
{
    return (feel.GAP_PX - feel.CATCH_PX) / (toCatch - 0.5);
}

export class BearChase
{
    /** Px from the bear to the cat along the tunnel. */
    gap: number;
    /** Time left of the current stumble (0 = running freely). */
    stumbleMs = 0;
    /** Time into the current lunge (-1 = none). */
    private lungeAt = -1;
    private untilLunge = 0;
    private lunges = 0;
    /** The ground the current (or last) stumble gives the bear, px (stumbleLoss()). */
    private loss = 0;

    constructor (private readonly feel: BearFeel)
    {
        this.gap = feel.GAP_PX;
        this.reset();
    }

    /** Back to the start of a stretch: the bear `gap` px behind (farther than usual eases in), no stumble, no lunge. */
    reset (gap = this.feel.GAP_PX): void
    {
        this.gap = gap;
        this.stumbleMs = 0;
        this.lungeAt = -1;
        this.lunges = 0;
        this.untilLunge = this.lungeWait();
    }

    /** The cat trips: it slows for a moment (a stumble during a stumble starts it again); `toCatch` such in a row are a catch. */
    stumble (toCatch: number): void
    {
        this.stumbleMs = this.feel.STUMBLE_MS;
        this.loss = stumbleLoss(this.feel, toCatch);
    }

    get stumbling (): boolean
    {
        return this.stumbleMs > 0;
    }

    /** The share of its running speed the cat has now. */
    get speedFactor (): number
    {
        return this.stumbling ? this.feel.STUMBLE_KEEP : 1;
    }

    get close (): boolean
    {
        return this.gap < this.feel.CLOSE_PX;
    }

    get caught (): boolean
    {
        return this.gap <= this.feel.CATCH_PX;
    }

    get lunging (): boolean
    {
        return this.lungeAt >= 0;
    }

    /** How much closer the bear looks now, mid-lunge (a bump up and back down), px. Never below the catch. */
    get lungeOffset (): number
    {
        if (this.lungeAt < 0) return 0;
        const bump = Math.sin(Math.PI * this.lungeAt / this.feel.LUNGE.MS) * this.feel.LUNGE.PX;
        return Math.min(bump, Math.max(0, this.gap - this.feel.CATCH_PX));
    }

    /**
     * Runs `dtMs` on: a stumbling cat loses the stumble's ground over STUMBLE_MS, a free one gains it back toward GAP_PX
     * (one stumble's in FORGIVE_S; from farther back the bear closes in at CLOSE_IN_PX_S). Returns whether a lunge began.
     */
    update (dtMs: number): { lunged: boolean }
    {
        const F = this.feel, dt = dtMs / 1000;
        if (this.stumbling) {
            this.gap -= this.loss * Math.min(dtMs, this.stumbleMs) / F.STUMBLE_MS;
            this.stumbleMs = Math.max(0, this.stumbleMs - dtMs);
        } else {
            this.gap = this.gap < F.GAP_PX ? Math.min(F.GAP_PX, this.gap + this.loss / F.FORGIVE_S * dt) : Math.max(F.GAP_PX, this.gap - F.CLOSE_IN_PX_S * dt);
        }
        this.gap = Math.max(this.gap, F.CATCH_PX);
        let lunged = false;
        if (this.lungeAt >= 0) {
            this.lungeAt += dtMs;
            if (this.lungeAt >= F.LUNGE.MS) this.lungeAt = -1;
        } else {
            this.untilLunge -= dtMs;
            if (this.untilLunge <= 0) {
                this.lungeAt = 0;
                this.lunges++;
                this.untilLunge = this.lungeWait();
                lunged = true;
            }
        }
        return { lunged };
    }

    /** The wait before the next lunge: EVERY_MS give or take JITTER, on a fixed rhythm (the golden ratio's steps). */
    private lungeWait (): number
    {
        const L = this.feel.LUNGE;
        const t = (this.lunges * 0.618034) % 1;
        return L.EVERY_MS * (1 + L.JITTER * (2 * t - 1));
    }
}

/** How loud the bear sounds at `gap` px behind the cat: `min` at `far` or farther, 1 at the catch, linear between. */
export function bearLoudness (gap: number, catchPx: number, far: number, min: number): number
{
    const t = Math.min(Math.max((far - gap) / (far - catchPx), 0), 1);
    return min + (1 - min) * t;
}
