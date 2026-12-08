/**
 * The blue bird inside a level (M12 step 9): a prop the little scenes move with their cues — it flies in and settles on its
 * perch, sits (chirping now and then), and flies off. Pure, so it is unit-tested in Node; src/entities/PerchBird.ts draws it.
 *
 * away → arriving → perched → leaving → gone. It flies along a curve: in from `arriveFrom` (px from the perch) and out to
 * `leaveTo`, easing into the perch and away from it, with a little lift in the middle of each flight.
 */

export type BirdPhase = 'away' | 'arriving' | 'perched' | 'leaving' | 'gone';

export interface BirdTiming
{
    arriveMs: number;
    leaveMs: number;
    arriveFrom: { dx: number; dy: number };
    leaveTo: { dx: number; dy: number };
    liftPx: number;             // how far the flight curves up in its middle
}

export class BirdFlight
{
    phase: BirdPhase;
    private ms = 0;

    /** `present`: sitting on its perch from the start (else away until `arrive()`). */
    constructor (readonly perch: { x: number; y: number }, private readonly timing: BirdTiming, present: boolean)
    {
        this.phase = present ? 'perched' : 'away';
    }

    /** Fly in to the perch (only from away); `now` = it is there at once (a skipped scene). */
    arrive (now = false): void
    {
        if (this.phase !== 'away') return;
        this.phase = now ? 'perched' : 'arriving';
        this.ms = 0;
    }

    /** Fly off (from the perch, or while still coming in); `now` = gone at once. */
    leave (now = false): void
    {
        if (this.phase === 'gone' || this.phase === 'leaving' && !now) return;
        this.phase = now || this.phase === 'away' ? 'gone' : 'leaving';
        this.ms = 0;
    }

    /** Advances the flight; returns the phase it entered this frame, if any. */
    update (deltaMs: number): BirdPhase | null
    {
        this.ms += deltaMs;
        if (this.phase === 'arriving' && this.ms >= this.timing.arriveMs) return this.enter('perched');
        if (this.phase === 'leaving' && this.ms >= this.timing.leaveMs) return this.enter('gone');
        return null;
    }

    get visible (): boolean
    {
        return this.phase !== 'away' && this.phase !== 'gone';
    }

    get flying (): boolean
    {
        return this.phase === 'arriving' || this.phase === 'leaving';
    }

    /** Facing: +1 right, -1 left. In from the right it faces left (and sits so); off to the right it faces right. */
    get facing (): 1 | -1
    {
        if (this.phase === 'leaving' || this.phase === 'gone') return this.timing.leaveTo.dx >= 0 ? 1 : -1;
        return this.timing.arriveFrom.dx > 0 ? -1 : 1;
    }

    get x (): number
    {
        return this.perch.x + this.offset().dx;
    }

    get y (): number
    {
        return this.perch.y + this.offset().dy;
    }

    private offset (): { dx: number; dy: number }
    {
        const T = this.timing;
        if (this.phase === 'arriving') {
            const t = Math.min(1, this.ms / T.arriveMs), left = 1 - (1 - (1 - t) * (1 - t));     // ease out: slows into the perch
            return { dx: T.arriveFrom.dx * left, dy: T.arriveFrom.dy * left - T.liftPx * Math.sin(Math.PI * t) };
        }
        if (this.phase === 'leaving' || this.phase === 'gone') {
            const t = this.phase === 'gone' ? 1 : Math.min(1, this.ms / T.leaveMs), gone = t * t;     // ease in: gathers speed
            return { dx: T.leaveTo.dx * gone, dy: T.leaveTo.dy * gone - T.liftPx * Math.sin(Math.PI * t) };
        }
        return this.phase === 'away' ? { dx: T.arriveFrom.dx, dy: T.arriveFrom.dy } : { dx: 0, dy: 0 };
    }

    private enter (phase: BirdPhase): BirdPhase
    {
        this.phase = phase;
        this.ms = 0;
        return phase;
    }
}

/**
 * A bird waiting for the cat on the way (M15 step 9): it sits until the cat comes near (within `nearX` across and `nearY`
 * up or down of its perch), then chirps, and `chirpMs` later says it is time to fly off. Pure; PerchBird asks it each
 * frame while the bird sits on its perch.
 */
export class BirdWait
{
    phase: 'waiting' | 'chirped' | 'done' = 'waiting';
    private ms = 0;

    constructor (private readonly perch: { x: number; y: number }, private readonly opts: { nearX: number; nearY: number; chirpMs: number }) {}

    /** The cat's feet (null = none to wait for: dying, in a scene); returns what to do this frame, if anything. */
    update (deltaMs: number, cat: { x: number; y: number } | null): 'chirp' | 'off' | null
    {
        if (this.phase === 'waiting') {
            if (!cat || !this.near(cat)) return null;
            this.phase = 'chirped';
            this.ms = 0;
            return 'chirp';
        }
        if (this.phase === 'chirped') {
            this.ms += deltaMs;
            if (this.ms < this.opts.chirpMs) return null;
            this.phase = 'done';
            return 'off';
        }
        return null;
    }

    near (cat: { x: number; y: number }): boolean
    {
        return Math.abs(cat.x - this.perch.x) <= this.opts.nearX && Math.abs(cat.y - this.perch.y) <= this.opts.nearY;
    }
}

/** How long a flight of (dx, dy) takes at `pxPerS`, never less than `minMs`. */
export function flightMs (dx: number, dy: number, pxPerS: number, minMs: number): number
{
    return Math.max(minMs, Math.round(Math.hypot(dx, dy) / pxPerS * 1000));
}
