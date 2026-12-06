/**
 * Glowing mushrooms of the deep woods (M14 step 5, ADR 0020): dark until the firefly flies close to their caps, then they
 * kindle (the glow eases in) and stay lit. Lit ones are lights in the dark, a trail of light that lasts through deaths and
 * goes out only when the level starts over. Pure, so it is unit-tested in Node; src/entities/GlowMushrooms.ts draws them
 * and the night's checkpoints (a cluster of big ones) kindle the same way when the cat reaches them.
 */

export type GlowPhase = 'dark' | 'kindling' | 'lit';

export class Glow
{
    phase: GlowPhase = 'dark';
    private ms = 0;

    constructor (private readonly kindleMs: number) {}

    /** Starts kindling (only from dark); true if it did. */
    kindle (): boolean
    {
        if (this.phase !== 'dark') return false;
        this.phase = 'kindling';
        this.ms = 0;
        return true;
    }

    /** Advances the kindling; true on the frame it is fully lit. */
    update (deltaMs: number): boolean
    {
        if (this.phase !== 'kindling') return false;
        this.ms += deltaMs;
        if (this.ms < this.kindleMs) return false;
        this.phase = 'lit';
        return true;
    }

    /** How bright it is (0 dark … 1 lit), eased in over the kindling. */
    get strength (): number
    {
        if (this.phase === 'dark') return 0;
        if (this.phase === 'lit') return 1;
        const t = Math.min(1, this.ms / this.kindleMs);
        return t * t * (3 - 2 * t);
    }
}

/** Is (fx, fy) — the firefly — within `reach` px of the cap of a mushroom standing at (x, y) with its cap `capY` px up? */
export function nearCap (x: number, y: number, capY: number, fx: number, fy: number, reach: number): boolean
{
    return Math.hypot(fx - x, fy - (y - capY)) <= reach;
}

/** A slow pulse of a lit mushroom's light (1 ± amount), out of step from one mushroom to the next by where it stands. */
export function glowPulse (ms: number, x: number, amount: number, periodMs: number): number
{
    return 1 + amount * Math.sin(2 * Math.PI * ms / periodMs + x * 0.37);
}
