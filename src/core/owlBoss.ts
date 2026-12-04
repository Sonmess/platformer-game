/**
 * The owl boss before the cottage (level 5): pure logic, no Phaser. It waits until the fight starts, then circles high
 * over the arena, comes to hover over the cat (aiming), marks the spot (locked: a hoot, a mark on the ground) and dives
 * at it in a straight line. If the cat dodged, the owl's talons stick in the ground for a moment (stuck): the only time
 * the claw can hurt it. Hurt, it flinches and flies back up; each lost life shortens the circling, and with the last one
 * it dives twice in a row (the first dive rebounds at once). With no lives left it flees and the fight is won.
 * Positions are the owl's centre in world px; y points down.
 */
export type OwlBossPhase = 'waiting' | 'circling' | 'aiming' | 'locked' | 'diving' | 'stuck' | 'hurt' | 'rising' | 'fleeing' | 'defeated';

export interface OwlBossTuning
{
    HP: number;
    /** Circling before each attack, by lives left (index = hp - 1): shorter as it gets angry. */
    CIRCLE_MS: readonly number[];
    CIRCLE_SPEED: number;       // px/s across the arena
    AIM_MS: number;             // hovering over the cat, following it
    AIM_SPEED: number;          // px/s while following
    LOCK_MS: number;            // the spot is marked: time to get out of the way
    DIVE_MS: number;
    STUCK_MS: number;           // talons in the ground: the claw can hurt it
    HURT_MS: number;
    RISE_SPEED: number;         // px/s back up to its height
    FLEE_MS: number;
    /** Dives in a row with its last life. */
    LAST_DIVES: number;
    /** The arena's sides are this far in from the edges for the owl (it never leaves the screen). */
    MARGIN: number;
    /** Its feet are this far below its centre (it stands on the ground with them). */
    FEET: number;
    FLEE: { dx: number; dy: number };
}

export interface ArenaSpan
{
    left: number;
    right: number;
    /** The height it circles at (its centre). */
    cruiseY: number;
}

export class OwlBoss
{
    phase: OwlBossPhase = 'waiting';
    hp: number;
    x: number;
    y: number;
    /** Where the dive strikes (its centre when it lands), fixed when it locks on. */
    target = { x: 0, y: 0 };
    /** Facing: 1 right, -1 left. */
    dir: 1 | -1 = -1;
    elapsedMs = 0;
    private divesLeft = 1;
    private from = { x: 0, y: 0 };

    constructor (private readonly t: OwlBossTuning, private readonly arena: ArenaSpan, private readonly home: { x: number; y: number })
    {
        this.hp = t.HP;
        this.x = home.x;
        this.y = home.y;
    }

    /** It can hurt the cat by touching it (flying or diving; not while stuck, hurt, rising or gone). */
    get harmful (): boolean
    {
        return this.phase === 'circling' || this.phase === 'aiming' || this.phase === 'locked' || this.phase === 'diving';
    }

    /** The claw can hurt it. */
    get vulnerable (): boolean
    {
        return this.phase === 'stuck';
    }

    /** Is the fight on (from the start until it flees)? */
    get fighting (): boolean
    {
        return this.phase !== 'waiting' && this.phase !== 'fleeing' && this.phase !== 'defeated';
    }

    /** The cat walked into the arena. */
    start (): void
    {
        if (this.phase !== 'waiting') return;
        this.enter('circling');
    }

    /**
     * `cat`: where a dive at the cat would strike — its centre x, and y = the owl's centre standing on the surface under
     * the cat (Game finds the ground). Returns the phase it entered this step, or null.
     */
    update (deltaMs: number, cat: { x: number; y: number }): OwlBossPhase | null
    {
        const T = this.t, s = deltaMs / 1000;
        this.elapsedMs += deltaMs;
        switch (this.phase) {
            case 'waiting':
            case 'defeated':
                return null;
            case 'circling': {
                this.y = approachTo(this.y, this.arena.cruiseY, T.RISE_SPEED * s);
                this.x += this.dir * T.CIRCLE_SPEED * s;
                if (this.x <= this.arena.left + T.MARGIN) { this.x = this.arena.left + T.MARGIN; this.dir = 1; }
                if (this.x >= this.arena.right - T.MARGIN) { this.x = this.arena.right - T.MARGIN; this.dir = -1; }
                if (this.elapsedMs >= T.CIRCLE_MS[Math.max(0, Math.min(T.CIRCLE_MS.length - 1, this.hp - 1))]) {
                    this.divesLeft = this.hp === 1 ? T.LAST_DIVES : 1;
                    return this.enter('aiming');
                }
                return null;
            }
            case 'aiming': {
                this.y = approachTo(this.y, this.arena.cruiseY, T.RISE_SPEED * s);
                const want = this.clampX(cat.x);
                if (want !== this.x) this.dir = want > this.x ? 1 : -1;
                this.x = approachTo(this.x, want, T.AIM_SPEED * s);
                if (this.elapsedMs >= T.AIM_MS) {
                    this.target = { x: this.clampX(cat.x), y: cat.y };
                    return this.enter('locked');
                }
                return null;
            }
            case 'locked':
                if (this.elapsedMs >= T.LOCK_MS) {
                    this.from = { x: this.x, y: this.y };
                    if (this.target.x !== this.x) this.dir = this.target.x > this.x ? 1 : -1;
                    return this.enter('diving');
                }
                return null;
            case 'diving': {
                const k = Math.min(1, this.elapsedMs / T.DIVE_MS), e = k * k;       // speeding up all the way down
                this.x = this.from.x + (this.target.x - this.from.x) * e;
                this.y = this.from.y + (this.target.y - this.from.y) * e;
                if (k < 1) return null;
                this.divesLeft--;
                return this.enter(this.divesLeft > 0 ? 'rising' : 'stuck');
            }
            case 'stuck':
                return this.elapsedMs >= T.STUCK_MS ? this.enter('rising') : null;
            case 'hurt':
                return this.elapsedMs >= T.HURT_MS ? this.enter('rising') : null;
            case 'rising':
                this.y = approachTo(this.y, this.arena.cruiseY, T.RISE_SPEED * s);
                if (this.y > this.arena.cruiseY) return null;
                // A rebound between two dives goes straight back to aiming; otherwise it circles again.
                return this.enter(this.divesLeft > 0 ? 'aiming' : 'circling');
            case 'fleeing': {
                const k = Math.min(1, this.elapsedMs / T.FLEE_MS);
                this.x = this.from.x + T.FLEE.dx * this.dir * k;
                this.y = this.from.y + T.FLEE.dy * k;
                return k >= 1 ? this.enter('defeated') : null;
            }
        }
    }

    /** A claw hit: only while it is stuck. Returns true if it hurt. */
    hit (): boolean
    {
        if (!this.vulnerable) return false;
        this.hp--;
        this.divesLeft = 0;
        if (this.hp <= 0) {
            this.from = { x: this.x, y: this.y };
            this.dir = this.x < (this.arena.left + this.arena.right) / 2 ? 1 : -1;      // off over the far side
            this.enter('fleeing');
        } else {
            this.enter('hurt');
        }
        return true;
    }

    /** Back to the start: full lives, waiting at home (the cat died; the fight starts again when it comes back). */
    reset (): void
    {
        if (this.phase === 'fleeing' || this.phase === 'defeated') return;      // a won fight stays won
        this.hp = this.t.HP;
        this.x = this.home.x;
        this.y = this.home.y;
        this.dir = -1;
        this.divesLeft = 1;
        this.enter('waiting');
    }

    private clampX (x: number): number
    {
        return Math.max(this.arena.left + this.t.MARGIN, Math.min(this.arena.right - this.t.MARGIN, x));
    }

    private enter (phase: OwlBossPhase): OwlBossPhase
    {
        this.phase = phase;
        this.elapsedMs = 0;
        return phase;
    }
}

function approachTo (v: number, target: number, step: number): number
{
    return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}
