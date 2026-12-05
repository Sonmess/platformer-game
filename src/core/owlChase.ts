/**
 * The owl at the end of level 1 (M12 step 6): asleep on its branch until the scene's cues wake it (it opens its eyes,
 * then hoots) and send it diving at the cat; it swoops down to just before the rock the cat ran into, brakes there with
 * its feathers ruffled, then flies back up and away out of the view. Not an enemy: it never touches the cat. Pure, so it
 * is unit-tested in Node; src/entities/PerchOwl.ts draws it.
 */

export type OwlChasePhase = 'asleep' | 'waking' | 'hooting' | 'awake' | 'diving' | 'braking' | 'leaving' | 'gone';
export type OwlChaseFrame = 'sleep' | 'sit' | 'spot' | 'fly' | 'scared';

export interface OwlChaseTiming
{
    wakeMs: number;         // eyes open …
    hootMs: number;         // … then the hoot
    diveMs: number;         // from the branch to the brake point
    brakeMs: number;        // hanging there, ruffled
    leaveMs: number;        // up and away
    dipPx: number;          // the dive swoops this far below the brake point before levelling out
    brakeBackPx: number;    // drifts back this far while braking
}

export interface Point { x: number; y: number }

const AFTER: Partial<Record<OwlChasePhase, OwlChasePhase>> = { waking: 'hooting', hooting: 'awake', diving: 'braking', braking: 'leaving', leaving: 'gone' };

/** A point on the quadratic curve a → b (pulled towards `c`) at t. */
function curve (a: Point, c: Point, b: Point, t: number): Point
{
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

export class OwlChase
{
    phase: OwlChasePhase = 'asleep';
    /** Where its feet are; `facing` 1 = right (towards the rock), -1 = left (leaving the way it came). */
    x: number;
    y: number;
    facing: 1 | -1 = 1;
    private ms = 0;

    constructor (readonly perch: Point, readonly brake: Point, readonly away: Point, private readonly timing: OwlChaseTiming)
    {
        this.x = perch.x;
        this.y = perch.y;
    }

    /** Time in the current phase. */
    get elapsedMs (): number
    {
        return this.ms;
    }

    /** The cue 'owl-wake': eyes open, then the hoot. */
    wake (): void
    {
        if (this.phase === 'asleep') this.enter('waking');
    }

    /** The cue 'owl-dive': off the branch (awake or not) at the brake point. */
    dive (): void
    {
        if (['asleep', 'waking', 'hooting', 'awake'].includes(this.phase)) this.enter('diving');
    }

    /** A skipped scene: it is simply gone. */
    vanish (): void
    {
        this.enter('gone');
    }

    /** One frame; returns the phase entered in it, if any. */
    update (deltaMs: number): OwlChasePhase | null
    {
        if (this.phase === 'asleep' || this.phase === 'awake' || this.phase === 'gone') return null;
        this.ms += deltaMs;
        const length = this.lengthOf(this.phase);
        let entered: OwlChasePhase | null = null;
        if (this.ms >= length) {
            const next = AFTER[this.phase]!;
            this.enter(next);
            entered = next;
        }
        this.place();
        return entered;
    }

    get frame (): OwlChaseFrame
    {
        switch (this.phase) {
            case 'asleep': return 'sleep';
            case 'hooting': return 'spot';
            case 'diving':
            case 'leaving': return 'fly';
            case 'braking': return 'scared';
            default: return 'sit';
        }
    }

    private lengthOf (phase: OwlChasePhase): number
    {
        const t = this.timing;
        return { waking: t.wakeMs, hooting: t.hootMs, diving: t.diveMs, braking: t.brakeMs, leaving: t.leaveMs }[phase as 'waking'] ?? Infinity;
    }

    private enter (phase: OwlChasePhase): void
    {
        this.phase = phase;
        this.ms = 0;
        this.facing = phase === 'leaving' ? -1 : 1;
        this.place();
    }

    private place (): void
    {
        const { perch, brake, away } = this, t = this.timing;
        const k = Math.min(1, this.ms / this.lengthOf(this.phase));
        let p: Point;
        switch (this.phase) {
            case 'diving':
                // Falling on its prey: slow off the branch, fast at the bottom, then levelling out at the brake point.
                p = curve(perch, { x: perch.x + (brake.x - perch.x) * 0.35, y: brake.y + t.dipPx }, brake, k * k);
                break;
            case 'braking':
                p = { x: brake.x - t.brakeBackPx * Math.sin(k * Math.PI / 2), y: brake.y - t.brakeBackPx * 0.5 * k };
                break;
            case 'leaving': {
                const from = { x: brake.x - t.brakeBackPx, y: brake.y - t.brakeBackPx * 0.5 };
                p = curve(from, { x: from.x, y: away.y + (from.y - away.y) * 0.3 }, away, k * k);
                break;
            }
            case 'gone':
                p = away;
                break;
            default:
                p = perch;
        }
        this.x = p.x;
        this.y = p.y;
    }
}
