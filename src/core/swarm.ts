/**
 * The firefly's swarm at the night's end (M14 step 11, pure): hidden until `arrive()`; then each firefly flies in from
 * over the trees to its own place in a cloud round the middle (eased over ARRIVE_MS), drifts there and blinks; once they
 * have all come, the night lifts over LIFT_MS (`lift` 0 … 1). Drawn by src/entities/Swarm.ts.
 */

import type { Point } from './firefly';

export interface SwarmTuning
{
    COUNT: number;
    SPREAD: { X_PX: number; Y_PX: number };
    FROM: { DX: number; DY: number };
    ARRIVE_MS: number;
    DRIFT: { PX: number; PERIOD_MS: number };
    BLINK_MS: number;
    LIFT_MS: number;
}

/** One firefly of the cloud as it is now: where, and how bright (0.4 … 1, blinking). */
export interface SwarmDot extends Point
{
    glow: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export class Swarm
{
    /** Time since it was called (-1 = not yet). */
    private ms = -1;

    constructor (readonly centre: Point, private readonly t: SwarmTuning) {}

    get arrived (): boolean
    {
        return this.ms >= 0;
    }

    /** How far the fireflies have come in (0 … 1). */
    get gathered (): number
    {
        return this.ms < 0 ? 0 : Math.min(1, this.ms / this.t.ARRIVE_MS);
    }

    /** How much of the night has lifted (0 … 1): it starts once they have all come. */
    get lift (): number
    {
        if (this.ms < 0) return 0;
        const k = Math.min(1, Math.max(0, (this.ms - this.t.ARRIVE_MS) / this.t.LIFT_MS));
        return k * k * (3 - 2 * k);
    }

    /** The swarm comes; `now` = it is there already and the night has lifted (a skipped scene). */
    arrive (now = false): boolean
    {
        if (this.ms >= 0 && !now) return false;
        this.ms = now ? this.t.ARRIVE_MS + this.t.LIFT_MS : 0;
        return true;
    }

    update (deltaMs: number): void
    {
        if (this.ms >= 0) this.ms += deltaMs;
    }

    /** Firefly `i`'s own place in the cloud (an even spread on a squashed disc, sunflower-style). */
    place (i: number): Point
    {
        const r = Math.sqrt((i + 0.5) / this.t.COUNT), a = i * GOLDEN_ANGLE;
        return { x: this.centre.x + Math.cos(a) * r * this.t.SPREAD.X_PX, y: this.centre.y + Math.sin(a) * r * this.t.SPREAD.Y_PX };
    }

    /** Every firefly now (none before it is called). */
    dots (): SwarmDot[]
    {
        if (this.ms < 0) return [];
        const T = this.t, out: SwarmDot[] = [];
        for (let i = 0; i < T.COUNT; i++) {
            // Each sets off a little later than the one before and eases in.
            const delay = (i / T.COUNT) * T.ARRIVE_MS * 0.4;
            const k = Math.min(1, Math.max(0, (this.ms - delay) / (T.ARRIVE_MS * 0.6)));
            const e = 1 - (1 - k) ** 3;
            const p = this.place(i), from = { x: this.centre.x + T.FROM.DX, y: this.centre.y + T.FROM.DY };
            const phase = (i * 0.618) % 1;
            const drift = Math.sin(2 * Math.PI * (this.ms / T.DRIFT.PERIOD_MS + phase)) * T.DRIFT.PX;
            const blink = 0.5 + 0.5 * Math.sin(2 * Math.PI * (this.ms / T.BLINK_MS + phase * 1.7));
            out.push({
                x: from.x + (p.x - from.x) * e + drift,
                y: from.y + (p.y - from.y) * e + Math.cos(2 * Math.PI * (this.ms / T.DRIFT.PERIOD_MS + phase)) * T.DRIFT.PX * 0.6,
                glow: 0.4 + 0.6 * blink
            });
        }
        return out;
    }
}
