// Animals on the river banks (M6 step 8c): decoration only, pure, unit-tested. Each waits hidden in the forest until the
// boat comes within `trigger` px of it, then runs out to the water's edge, does its thing there for a while (`actMs`),
// and goes back into the forest. Its position is `offset`: px from the water's edge, out into the bank.

export type ShorePhase = 'hidden' | 'coming' | 'acting' | 'leaving' | 'gone';

export interface ShoreFeel
{
    TRIGGER: number;        // px ahead of the boat at which it sets off
    FAR: number;            // where it comes from (in the forest)
    NEAR: number;           // where it stops by the water
    SPEED: number;          // px/s on the way out
    ACT_MS: number;         // how long it stays at the water
    LEAVE_SPEED: number;    // px/s on the way back
    /** Where it goes when it leaves: back to FAR (default), or below 0 = into the water (a beaver jumping in). */
    LEAVE_TO?: number;
}

export class ShoreVisit
{
    phase: ShorePhase = 'hidden';
    offset: number;
    /** Time spent in the current phase, ms. */
    phaseMs = 0;

    constructor (readonly z: number, private readonly feel: ShoreFeel)
    {
        this.offset = feel.FAR;
    }

    /** How far into its stay at the water it is (0..1); 0 outside it. */
    get acted (): number
    {
        return this.phase === 'acting' ? Math.min(1, this.phaseMs / this.feel.ACT_MS) : 0;
    }

    /** Advances with the boat at \`boatZ\`. Returns the phase it just entered, if it changed. */
    update (deltaMs: number, boatZ: number): ShorePhase | null
    {
        const F = this.feel, was = this.phase;
        // The boat came back from behind (a crash, back at a buoy): everything as it was.
        if (boatZ < this.z - F.TRIGGER - 1 && this.phase !== 'hidden') this.reset();
        this.phaseMs += deltaMs;
        const dt = deltaMs / 1000;
        switch (this.phase) {
        case 'hidden':
            if (boatZ >= this.z - F.TRIGGER) this.enter('coming');
            break;
        case 'coming':
            this.offset = Math.max(F.NEAR, this.offset - F.SPEED * dt);
            if (this.offset === F.NEAR) this.enter('acting');
            break;
        case 'acting':
            if (this.phaseMs >= F.ACT_MS) this.enter('leaving');
            break;
        case 'leaving': {
            const to = F.LEAVE_TO ?? F.FAR, dir = Math.sign(to - this.offset);
            this.offset += dir * F.LEAVE_SPEED * dt;
            if (dir === 0 || Math.sign(to - this.offset) !== dir) { this.offset = to; this.enter('gone'); }
            break;
        }
        }
        return this.phase !== was ? this.phase : null;
    }

    reset (): void
    {
        this.phase = 'hidden';
        this.offset = this.feel.FAR;
        this.phaseMs = 0;
    }

    private enter (phase: ShorePhase): void
    {
        this.phase = phase;
        this.phaseMs = 0;
    }
}
