/**
 * The end of the bear's run (M13 step 10): at the route's end a chasm across the whole tunnel, then a lip of rock and the
 * cave mouth. The last leap never fails: in the last hop's length before the chasm a jump that would come down in it
 * waits until it would clear it, and a cat still on the floor right at the edge jumps by itself. The bear stops at the
 * edge and roars; the eye stops outside the mouth and the cat runs out past it. Pure (positions as in src/core/chase.ts:
 * `z` along the tunnel), unit-tested.
 */

export interface FinaleConfig
{
    CHASM_PX: number;           // how long the chasm is along the tunnel (wider than a crack)
    LIP_PX: number;             // rock between its far edge and the cave mouth
    LAND_MARGIN_PX: number;     // a leap comes down at least this far past the far edge
    TAKEOFF_PX: number;         // still on the floor this close to the edge: the cat jumps by itself
    EYE_STOP_PX: number;        // the eye stops following the cat this far before the mouth (it sees the mouth from outside)
    BEAR_STOP_PX: number;       // the bear stops this far before the edge
    OUT_PX: number;             // this far past the mouth the cat is out of sight
    HOLD_MS: number;            // then the bear roars on alone this long before the results
}

export type FinalePhase = 'run' | 'approach' | 'leap' | 'escape' | 'done';

/** How far a hop carries the running cat: its time in the air × the speed. */
export function hopDistance (feel: { HEIGHT_PX: number; TIME_TO_APEX: number; FALL_MULT: number }, speed: number): number
{
    const gravity = 2 * feel.HEIGHT_PX / feel.TIME_TO_APEX ** 2;
    const fall = Math.sqrt(2 * feel.HEIGHT_PX / (gravity * feel.FALL_MULT));
    return (feel.TIME_TO_APEX + fall) * speed;
}

export class ChaseFinale
{
    phase: FinalePhase = 'run';
    /** The last leap: the player's own jump, or the cat's by itself (null until it leaps). */
    leap: 'own' | 'auto' | null = null;
    roared = false;
    private wantJump = false;
    private outMs = 0;

    /** `end` = the chasm's near edge (the route's end); `hopPx` = how far a hop carries the cat at full speed. */
    constructor (readonly end: number, private readonly cfg: FinaleConfig, readonly hopPx: number) {}

    get chasmTo (): number { return this.end + this.cfg.CHASM_PX; }
    get mouthZ (): number { return this.chasmTo + this.cfg.LIP_PX; }
    get eyeStop (): number { return this.mouthZ - this.cfg.EYE_STOP_PX; }
    get bearStop (): number { return this.end - this.cfg.BEAR_STOP_PX; }
    get outZ (): number { return this.mouthZ + this.cfg.OUT_PX; }
    /** From here on the last stretch: no obstacles count, the cat runs at full speed, jumps are looked after. */
    get approachFrom (): number { return this.end - this.hopPx; }
    /** The earliest a jump clears the chasm (it comes down LAND_MARGIN_PX past the far edge). */
    get earliestLeap (): number { return this.chasmTo + this.cfg.LAND_MARGIN_PX - this.hopPx; }

    /** Whether the cat at `z` is in the last stretch (or past it): nothing hurts or trips it any more. */
    ending (z: number): boolean
    {
        return this.phase !== 'run' || z >= this.approachFrom;
    }

    /** Where the bear is drawn: behind the cat, but never past its stop at the edge. */
    bearAt (bearZ: number): number
    {
        return Math.min(bearZ, this.bearStop);
    }

    /**
     * One frame: where the cat is, whether it is in the air, whether the jump key went down, where the bear would be.
     * Returns the jump to start now (null = none), whether the bear roars now (it got to the edge), whether the cat just ran
     * out of the mouth, and whether it is all over (the results).
     */
    update (deltaMs: number, z: number, airborne: boolean, jumpPressed: boolean, bearZ: number):
        { jump: 'own' | 'auto' | null; roar: boolean; out: boolean; done: boolean }
    {
        const res = { jump: null as 'own' | 'auto' | null, roar: false, out: false, done: false };
        if (this.phase === 'run') {
            if (z < this.approachFrom) {
                if (jumpPressed) res.jump = 'own';
                return res;
            }
            this.phase = 'approach';
        }
        if (this.phase === 'approach') {
            if (jumpPressed && !airborne) this.wantJump = true;
            if (!airborne && this.wantJump && z >= this.earliestLeap) res.jump = 'own';
            else if (!airborne && z >= this.end - this.cfg.TAKEOFF_PX) res.jump = 'auto';
            if (res.jump) {
                this.leap = res.jump;
                this.phase = 'leap';
            }
        } else if (this.phase === 'leap') {
            if (!airborne) this.phase = 'escape';
        }
        if (!this.roared && bearZ >= this.bearStop) res.roar = this.roared = true;
        if (this.phase === 'escape' && z >= this.outZ) {
            if (this.outMs === 0) res.out = true;
            this.outMs += deltaMs;
            if (this.outMs >= this.cfg.HOLD_MS) {
                this.phase = 'done';
                res.done = true;
            }
        }
        return res;
    }
}
