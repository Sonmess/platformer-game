// The way home (M7 step 7): pure, unit-tested. After the cat touches the goal at the cottage the controls are off and
// this drives the little scene: walk to the door → the door opens → the cat steps in → the door shuts → home.

export type HomePhase = 'walking' | 'opening' | 'entering' | 'closing' | 'home';

export interface HomeTiming
{
    ARRIVE_PX: number;          // close enough to the door's centre
    MAX_WALK_MS: number;        // the door opens after this even if the cat never got there
    OPEN_MS: number;
    ENTER_MS: number;
    CLOSE_MS: number;
}

const NEXT: Record<Exclude<HomePhase, 'walking' | 'home'>, HomePhase> = { opening: 'entering', entering: 'closing', closing: 'home' };

export class Homecoming
{
    phase: HomePhase = 'walking';
    private ms = 0;

    constructor (readonly doorX: number, private readonly timing: HomeTiming) {}

    /**
     * Advances by `deltaMs` with the cat's centre at `catX`. Returns which way the cat walks (-1, 0, 1) and the phase
     * entered in this step (null if none), so the scene can open the door, fade the cat and so on exactly once.
     */
    update (deltaMs: number, catX: number): { walk: -1 | 0 | 1; entered: HomePhase | null }
    {
        const t = this.timing;
        this.ms += deltaMs;
        if (this.phase === 'walking') {
            const off = this.doorX - catX;
            if (Math.abs(off) > t.ARRIVE_PX && this.ms < t.MAX_WALK_MS) return { walk: off > 0 ? 1 : -1, entered: null };
            return this.enter('opening');
        }
        if (this.phase === 'home') return { walk: 0, entered: null };
        const length = this.phase === 'opening' ? t.OPEN_MS : this.phase === 'entering' ? t.ENTER_MS : t.CLOSE_MS;
        return this.ms >= length ? this.enter(NEXT[this.phase]) : { walk: 0, entered: null };
    }

    private enter (phase: HomePhase): { walk: 0; entered: HomePhase }
    {
        this.phase = phase;
        this.ms = 0;
        return { walk: 0, entered: phase };
    }
}
