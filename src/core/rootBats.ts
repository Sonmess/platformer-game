import { hash01 } from './river';

/**
 * Bats sitting on a root in the bear's run (2026-12-18, the user's idea): while they sit there the root is too tall to
 * jump (the cat would leap into them: a stumble, as running into a root); a meow from within reach sends them off, and
 * then it is a root like any other. Pure and deterministic; positions as in src/core/chase.ts (`x` across, `z` along,
 * `h` up). They take off one after another and fly back over the cat and the bear (away from the eye), rising, and are gone.
 */
export interface RootBatsTuning
{
    EVERY_PX: number;           // one bat every this many px of the root's width
    BLOCK_HEIGHT: number;       // while they sit there, the root counts as this tall (more than a jump clears)
    REACH_PX: number;           // a meow sends them off from this far ahead of the cat …
    BEHIND_PX: number;          // … down to this far behind it (they are on the cat's face)
    FLIGHT: { STAGGER_MS: number; MS: number; SPEED: number; RISE_PX: number; SWERVE_PX: number; FLAP_HZ: number };
}

export type RootBatsPhase = 'perched' | 'flying' | 'gone';

/** Where the bats sit across a root `width` wide (offsets from its middle), evenly with a little jitter. */
export function batsOnRoot (width: number, every: number, seed: number): number[]
{
    const n = Math.max(1, Math.round(width / every)), step = width / n;
    return Array.from({ length: n }, (_, i) => -width / 2 + step * (i + 0.5) + (hash01(seed, i, 91) - 0.5) * step * 0.4);
}

/** Whether a meow by a cat at `catZ` reaches the bats on a root at `z`. */
export function meowReachesBats (catZ: number, z: number, reach: number, behind: number): boolean
{
    return z - catZ <= reach && catZ - z <= behind;
}

/** The bats of one root: sitting, then flying off (from a meow, or startled by the cat running into them), then gone. */
export class RootBats
{
    phase: RootBatsPhase = 'perched';
    /** Time since they took off. */
    ms = 0;

    constructor (readonly tuning: RootBatsTuning) {}

    /** While they sit there the root is too tall to jump. */
    get blocks (): boolean
    {
        return this.phase === 'perched';
    }

    /** Off they go; true only the first time. */
    scare (): boolean
    {
        if (this.phase !== 'perched') return false;
        this.phase = 'flying';
        this.ms = 0;
        return true;
    }

    update (deltaMs: number): void
    {
        if (this.phase !== 'flying') return;
        this.ms += deltaMs;
        const F = this.tuning.FLIGHT;
        if (this.ms >= F.MS + F.STAGGER_MS * 8) this.phase = 'gone';
    }

    /** Back on the root (a respawn, a teleport). */
    reset (): void
    {
        this.phase = 'perched';
        this.ms = 0;
    }

    /**
     * Bat `i` of `n` while flying: how far it has come from its seat (`dx` across, `dz` along: back, `dh` up), its wing
     * beat (0 / 1), or null before it takes off (still sitting) or once it is gone.
     */
    flight (i: number, n: number, seed: number): { dx: number; dz: number; dh: number; wing: 0 | 1 } | null
    {
        const F = this.tuning.FLIGHT;
        if (this.phase === 'perched') return null;
        // The nearest the cat's middle goes first: from the middle out, a little shuffled.
        const order = Math.abs(i - (n - 1) / 2) + hash01(seed, i, 92) * 0.8;
        const t = (this.ms - order * F.STAGGER_MS) / F.MS;
        if (t < 0) return { dx: 0, dz: 0, dh: 0, wing: 0 };
        if (t >= 1) return null;
        const side = hash01(seed, i, 93) * 2 - 1;
        return {
            dx: side * F.SWERVE_PX * t + Math.sin(t * Math.PI * 3 + i) * F.SWERVE_PX * 0.15,
            dz: -F.SPEED * F.MS / 1000 * t,
            dh: F.RISE_PX * (1 - (1 - t) * (1 - t)),
            wing: Math.floor(t * F.MS / 1000 * F.FLAP_HZ * 2) % 2 as 0 | 1
        };
    }
}
