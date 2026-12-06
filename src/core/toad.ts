/**
 * The toad of the deep woods (M14 step 6, ADR 0020): it sits, and when the firefly comes within its reach it puffs up
 * (a warning), following it with its eyes, then shoots its tongue at where the firefly is right then. If the tip catches the firefly, the firefly goes dark for
 * a while. It never hurts the cat. Pure, so it is unit-tested in Node; src/entities/Toad.ts draws it.
 *
 * sitting → aiming (AIM_MS, the warning: a meow now stops it; the firefly leaving its reach ends it) → shooting (out over SHOOT_MS, a hit is checked at the
 * tip) → retracting (RETRACT_MS) → sitting again, resting REST_MS before it can aim again.
 */

import type { Point } from './firefly';

export type ToadPhase = 'sitting' | 'aiming' | 'shooting' | 'retracting';

export interface ToadTuning
{
    REACH_PX: number;       // the firefly this near its mouth: it aims
    AIM_MS: number;
    SHOOT_MS: number;
    RETRACT_MS: number;
    REST_MS: number;
    HIT_PX: number;         // the tip this near the firefly catches it
}

export class ToadTongue
{
    phase: ToadPhase = 'sitting';
    /** Where the tongue goes: the firefly while it aims, fixed once the tongue is out. */
    target: Point | null = null;
    private ms = 0;
    private restMs = 0;
    private caught = false;

    constructor (private readonly t: ToadTuning) {}

    /** How far out the tongue is (0 in … 1 at the target). */
    get reach (): number
    {
        if (this.phase === 'shooting') return Math.min(1, this.ms / this.t.SHOOT_MS);
        if (this.phase === 'retracting') return Math.max(0, 1 - this.ms / this.t.RETRACT_MS);
        return 0;
    }

    /** The tongue's tip, from the mouth toward the target. */
    tip (mouth: Point): Point
    {
        const r = this.reach, t = this.target ?? mouth;
        return { x: mouth.x + (t.x - mouth.x) * r, y: mouth.y + (t.y - mouth.y) * r };
    }

    /** Scared (a meow) or gone: no aiming; a tongue already out comes back in. */
    stop (): void
    {
        if (this.phase === 'aiming') { this.phase = 'sitting'; this.target = null; }
        else if (this.phase === 'shooting') this.retract();
    }

    /** Its tongue shoots at `target` at once (a scene's cue, M14 step 11): no aiming. */
    shootAt (target: Point): void
    {
        this.phase = 'shooting';
        this.ms = 0;
        this.target = { ...target };
        this.caught = false;
    }

    /** All back as at the start (the toad back on its spot after the cat's death). */
    reset (): void
    {
        this.phase = 'sitting';
        this.target = null;
        this.ms = this.restMs = 0;
        this.caught = false;
    }

    /**
     * Advances it. `firefly` = where the firefly is, or null when there is none to catch (dark already, none in the level).
     * Returns 'aim' when it starts aiming, 'shoot' when the tongue goes out, 'hit' on the frame the tip catches the firefly.
     */
    update (deltaMs: number, mouth: Point, firefly: Point | null): 'aim' | 'shoot' | 'hit' | null
    {
        const T = this.t;
        this.ms += deltaMs;
        switch (this.phase) {
            case 'sitting':
                this.restMs = Math.max(0, this.restMs - deltaMs);
                if (firefly && this.restMs === 0 && Math.hypot(firefly.x - mouth.x, firefly.y - mouth.y) <= T.REACH_PX) {
                    this.phase = 'aiming';
                    this.ms = 0;
                    this.target = { ...firefly };
                    return 'aim';
                }
                return null;
            case 'aiming':
                if (!firefly || Math.hypot(firefly.x - mouth.x, firefly.y - mouth.y) > T.REACH_PX) {
                    this.phase = 'sitting';                 // it got away: no shot, no rest
                    this.target = null;
                    return null;
                }
                this.target = { ...firefly };
                if (this.ms < T.AIM_MS) return null;
                this.phase = 'shooting';
                this.ms = 0;
                this.caught = false;
                return 'shoot';
            case 'shooting': {
                const tip = this.tip(mouth);
                if (firefly && !this.caught && Math.hypot(firefly.x - tip.x, firefly.y - tip.y) <= T.HIT_PX) {
                    this.caught = true;
                    this.retract();
                    return 'hit';
                }
                if (this.ms >= T.SHOOT_MS) this.retract();
                return null;
            }
            case 'retracting':
                if (this.ms >= T.RETRACT_MS) {
                    this.phase = 'sitting';
                    this.target = null;
                    this.restMs = T.REST_MS;
                }
                return null;
        }
    }

    /** Back in from where the tip is now (so a tongue stopped half out does not jump). */
    private retract (): void
    {
        const r = this.reach;
        this.phase = 'retracting';
        this.ms = (1 - r) * this.t.RETRACT_MS;
    }
}
