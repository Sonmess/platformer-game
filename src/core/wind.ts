/**
 * Wind on the ridge (M15 step 7), pure: each Tiled `wind` zone runs its own gust cycle, calm → warning → gust → fading →
 * calm. While it warns the grass and leaves stir and lines streak through the air (and it is heard); the gust then rises
 * over RISE_MS, blows GUST_MS in all, and dies away over FADE_MS. A gust pushes the cat along the wind (`dir`), harder in
 * the air (AIR_MULT); a cat holding on to a vine or trunk is not pushed. Time is carried over from phase to phase, so the
 * cycle comes out the same at any frame rate.
 */

export type WindPhase = 'calm' | 'warning' | 'gust' | 'fading';

export interface WindTuning
{
    CALM_MS: number;
    WARN_MS: number;
    /** The gust's rise to full strength, at the start of GUST_MS. */
    RISE_MS: number;
    GUST_MS: number;
    FADE_MS: number;
    /** × the push while the cat is in the air (no ground under the paws to brace on). */
    AIR_MULT: number;
}

const NEXT: Record<WindPhase, WindPhase> = { calm: 'warning', warning: 'gust', gust: 'fading', fading: 'calm' };

export class Gust
{
    phase: WindPhase = 'calm';
    elapsedMs = 0;

    /** `offsetMs` = how far into the cycle it starts (zones side by side need not blow together). */
    constructor (private readonly t: WindTuning, offsetMs = 0)
    {
        this.update(offsetMs);
    }

    /** Length of the current phase. */
    get durationMs (): number
    {
        const t = this.t;
        return this.phase === 'calm' ? t.CALM_MS : this.phase === 'warning' ? t.WARN_MS : this.phase === 'gust' ? t.GUST_MS : t.FADE_MS;
    }

    /** One whole cycle. */
    get cycleMs (): number
    {
        const t = this.t;
        return t.CALM_MS + t.WARN_MS + t.GUST_MS + t.FADE_MS;
    }

    /** 0..1: how hard it blows now (0 while calm and while it only warns). */
    get strength (): number
    {
        if (this.phase === 'gust') return this.t.RISE_MS > 0 ? Math.min(1, this.elapsedMs / this.t.RISE_MS) : 1;
        if (this.phase === 'fading') return Math.max(0, 1 - this.elapsedMs / this.t.FADE_MS);
        return 0;
    }

    /** 0..1 through the warning (the stirring grows toward the gust); 0 in the other phases. */
    get warning (): number
    {
        return this.phase === 'warning' ? Math.min(1, this.elapsedMs / this.t.WARN_MS) : 0;
    }

    /** Advances the cycle; returns the phases entered on the way (in order; usually none or one). */
    update (deltaMs: number): WindPhase[]
    {
        const entered: WindPhase[] = [];
        this.elapsedMs += Math.max(0, deltaMs);
        while (this.elapsedMs >= this.durationMs) {
            this.elapsedMs -= this.durationMs;
            this.phase = NEXT[this.phase];
            entered.push(this.phase);
        }
        return entered;
    }
}

export interface WindCat
{
    /** No ground under the paws. */
    airborne: boolean;
    /** Holding on to a vine or trunk: the wind does not push it (a strong gust tears it off a vine: `blowsOffVine`). */
    climbing: boolean;
}

/**
 * Does the gust tear a climbing cat off what it holds (2026-12-18)? Only a vine (it swings in the wind; a trunk stands),
 * and only once the gust is at least `threshold` strong (0..1).
 */
export function blowsOffVine (kind: string | null, strength: number, threshold: number): boolean
{
    return kind === 'vine' && strength >= threshold;
}

/** The push on the cat (px/s, + = right) from a zone blowing `dir` at `power` px/s with this strength. */
export function windPush (power: number, dir: 1 | -1, strength: number, cat: WindCat, airMult: number): number
{
    if (cat.climbing || strength <= 0) return 0;
    return dir * power * strength * (cat.airborne ? airMult : 1);
}

/** Tiled's `dir` property: 'left' / -1 blow to the left, anything else to the right. */
export function windDir (value: unknown): 1 | -1
{
    return value === 'left' || value === -1 || value === '-1' ? -1 : 1;
}
