/**
 * The spider of the deep woods (M14 step 7, ADR 0020): it hangs on its thread in the dark (only its eyes show), and when
 * the cat comes under it, it twitches (a warning), drops fast to just above the ground, waits a moment and climbs back
 * up. Touching it hurts. Pure, so it is unit-tested in Node; src/entities/Spider.ts draws it.
 *
 * hanging → twitching (WARN_MS) → dropping (DROP_PX_S) → holding (HOLD_MS) → climbing (CLIMB_PX_S) → resting (REST_MS,
 * it cannot drop again yet) → hanging. `offset` = how far below its anchor the spider (its hitbox centre) is.
 * A cat running under it at full speed is past before it lands; one that stops under it is caught.
 */

export type SpiderPhase = 'hanging' | 'twitching' | 'dropping' | 'holding' | 'climbing' | 'resting';

export interface SpiderTuning
{
    HANG_PX: number;            // where it hangs, below the anchor
    TRIGGER_X: number;          // the cat this near sideways …
    TRIGGER_BELOW: number;      // … and at most this far below it: it drops
    WARN_MS: number;
    DROP_PX_S: number;
    HOLD_MS: number;
    CLIMB_PX_S: number;
    REST_MS: number;
}

export class SpiderDrop
{
    phase: SpiderPhase = 'hanging';
    offset: number;
    private ms = 0;

    /** `bottom` = the lowest offset it drops to (just above the ground under it, or as far as its thread goes). */
    constructor (private readonly t: SpiderTuning, readonly bottom: number)
    {
        this.offset = t.HANG_PX;
    }

    /** All back as at the start (the cat came back after a death). */
    reset (): void
    {
        this.phase = 'hanging';
        this.offset = this.t.HANG_PX;
        this.ms = 0;
    }

    /** Scared (a meow): no drop now; it climbs back up its thread. */
    climbBack (): void
    {
        if (this.phase === 'twitching') this.enter('hanging');
        else if (this.phase === 'dropping' || this.phase === 'holding') this.enter('climbing');
    }

    /**
     * Advances it. `cat` = the cat's centre relative to the spider (x across, y down; null = no cat to drop on, e.g. dying).
     * Returns the phase it entered this frame, if any.
     */
    update (deltaMs: number, cat: { x: number; y: number } | null): SpiderPhase | null
    {
        const T = this.t, dt = deltaMs / 1000;
        this.ms += deltaMs;
        switch (this.phase) {
            case 'hanging':
                if (cat && Math.abs(cat.x) <= T.TRIGGER_X && cat.y > 0 && cat.y <= T.TRIGGER_BELOW) return this.enter('twitching');
                return null;
            case 'twitching':
                return this.ms >= T.WARN_MS ? this.enter('dropping') : null;
            case 'dropping':
                this.offset = Math.min(this.bottom, this.offset + T.DROP_PX_S * dt);
                return this.offset >= this.bottom ? this.enter('holding') : null;
            case 'holding':
                return this.ms >= T.HOLD_MS ? this.enter('climbing') : null;
            case 'climbing':
                this.offset = Math.max(T.HANG_PX, this.offset - T.CLIMB_PX_S * dt);
                return this.offset <= T.HANG_PX ? this.enter('resting') : null;
            case 'resting':
                return this.ms >= T.REST_MS ? this.enter('hanging') : null;
        }
    }

    /** The drop's length from where it hangs (for the drawing and the tests). */
    get dropPx (): number
    {
        return this.bottom - this.t.HANG_PX;
    }

    private enter (phase: SpiderPhase): SpiderPhase
    {
        this.phase = phase;
        this.ms = 0;
        return phase;
    }
}
