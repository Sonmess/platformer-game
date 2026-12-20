import { aimPoint, swoopAt } from './owlStrike';

/**
 * The owl boss before the cottage (the dawn, level 9): pure logic, no Phaser. Reworked 2026-12-20 (docs/gameplan.md,
 * "Súboj so sovou — prestavba"): three attacks in a pattern by the life it is on, each announced ahead.
 * - swoop: it flies up and off the top of the screen (departing), an arrow at the edge shows where it will come from while
 *   it aims (warning), the spot locks (swoopLocked: a mark on the ground) and it swoops through it from one side to the
 *   other (the hill's `swoopAt()`), out of the screen; then it comes back (returning). A 'swoop-back' step follows the
 *   swoop before it at once, from the other side.
 * - throw: it follows the cat high up with a pine cone in its talons and drops it over the cat, a random COUNT.MIN..MAX
 *   times (2026-12-20: 5–8, quick; Game turns the drops into falling cones, src/core/cone.ts).
 * - slam: it hovers over the cat following it (aiming), marks the spot (locked), dives into it and sticks in the ground,
 *   dazed (stuck): the only time the claw can hurt it. HITS claws take a life (hurt, then it flies back up); a slam the
 *   cat does not use costs nothing (its hits stay).
 * Between attacks it circles (harmless). With no lives left it stays dazed in the ground (beaten) until the finale makes it
 * flee. The cat dying resets the life it is on (hits back to 0), not the lives it lost.
 * Positions are the owl's centre in world px; y points down.
 */
export type OwlBossPhase =
    | 'waiting' | 'circling' | 'returning'
    | 'aiming' | 'locked' | 'diving' | 'stuck' | 'rising'
    | 'departing' | 'warning' | 'swoopLocked' | 'swooping'
    | 'throwing'
    | 'hurt' | 'beaten' | 'fleeing' | 'defeated';

export type OwlAttack = 'swoop' | 'swoop-back' | 'throw' | 'slam';

export interface OwlBossTuning
{
    HP: number;
    /** Claw hits that take one life. */
    HITS: number;
    /** The attacks of each life, in order, repeated (index = lives lost). */
    PATTERNS: readonly (readonly OwlAttack[])[];
    /** Circling between two attacks, by life (index = lives lost). */
    CIRCLE_MS: readonly number[];
    CIRCLE_SPEED: number;       // px/s across the arena
    AIM_MS: number;             // the slam: hovering over the cat, following it
    AIM_SPEED: number;          // px/s while following
    AIM_NEAR_PX: number;        // over the cat = this close (farther, it flies over at RETURN_SPEED)
    AIM_MAX_MS: number;         // it locks after this long anyway
    LOCK_MS: number;            // the slam's spot is marked: time to get out of the way
    DIVE_MS: number;
    STUCK_MS: number;           // dazed in the ground: the claw can hurt it (the difficulty's pace overrides it)
    HURT_MS: number;
    RISE_SPEED: number;         // px/s back up to its height
    RETURN_SPEED: number;       // px/s back into the arena after a swoop
    FLEE_MS: number;
    SWOOP: {
        DX: number; DY: number;             // its swoop starts this far behind and above the spot (swoopAt())
        LOW_PX: number;                     // its centre this far above the ground at the lowest point
        DEPART_SPEED: number;               // px/s up and off the screen to where it will swoop from
        DEPART_MAX_MS: number;              // never longer (then it warns from where it got to)
        WARN_MS: number;                    // the arrow at the edge, aiming
        LOCK_MS: number;                    // the spot is fixed (the mark), it gets into place
        SWOOP_MS: number;
        LEAD: readonly boolean[];           // by life: aims ahead of a running cat (as on the hill)
        MAX_LEAD_PX: number;
        MARK_UNTIL: number;                 // the mark goes once the swoop is this far through (0..1)
    };
    THROW: {
        COUNT: { MIN: number; MAX: number }; // cones per throw: random in this range (the pace may lower MAX)
        SPEED: number;                      // px/s following the cat high up
        FIRST_MS: number;                   // the cone shown in its talons before the first drop
        EVERY_MS: number;                   // at least this between two drops (× the pace's WARN)
        NEAR_PX: number;                    // drops once this close over the cat
        MAX_WAIT_MS: number;                // drops anyway after this long
        AFTER_MS: number;                   // after the last drop, then it circles
        REGRAB_MS: number;                  // a new cone shows in its talons this long after a drop
    };
    /** The arena's sides are this far in from the edges for the owl. */
    MARGIN: number;
    /** Its feet are this far below its centre (it stands on the ground with them). */
    FEET: number;
    FLEE: { dx: number; dy: number };
}

/** The difficulty's pace (OWL_BOSS.PACE, read when the fight starts): × the pauses and the warnings, the dazed time, at most this many cones a throw. */
export interface BossPace
{
    PAUSE: number;
    WARN: number;
    STUCK_MS: number;
    CONES_MAX: number;
}

export interface ArenaSpan
{
    left: number;
    right: number;
    /** The height it circles at (its centre). */
    cruiseY: number;
}

/** The cat for the owl: its centre x, run speed and the top of the ground under it. */
export interface BossCat
{
    x: number;
    vx: number;
    ground: number;
}

export interface Point { x: number; y: number }

/** A cone let go: where (the owl's talons). */
export type ConeDrop = Point;

export class OwlBoss
{
    phase: OwlBossPhase = 'waiting';
    hp: number;
    /** Claw hits on the life it is on. */
    hits = 0;
    x: number;
    y: number;
    /** Where the attack strikes (its centre at the slam's landing / the swoop's lowest point), fixed when it locks. */
    target = { x: 0, y: 0 };
    /** The ground under the target (the mark's spot). */
    ground = 0;
    /** Facing / swoop direction: 1 right, -1 left. */
    dir: 1 | -1 = -1;
    elapsedMs = 0;
    /** The attack now (or the next, while circling). */
    attack: OwlAttack = 'slam';
    /** Cones still to drop in this throw. */
    conesLeft = 0;
    /** Since its last drop (the throw). */
    sinceDropMs = 0;
    /** The slam: time it has hovered over the cat. */
    private hoverMs = 0;
    private step = 0;
    private from = { x: 0, y: 0 };
    private pace: BossPace = { PAUSE: 1, WARN: 1, STUCK_MS: 0, CONES_MAX: Infinity };
    /** Cones in this throw (drawn when it starts). */
    private batch = 0;
    private drops: ConeDrop[] = [];

    /** `random` (0..1) picks the cones a throw; tests pass a fixed one. */
    constructor (private readonly t: OwlBossTuning, private readonly arena: ArenaSpan, private readonly home: Point,
        private readonly random: () => number = Math.random)
    {
        this.hp = t.HP;
        this.x = home.x;
        this.y = home.y;
    }

    /** Touching it hurts the cat: only while it attacks (the slam's dive, the swoop). */
    get harmful (): boolean
    {
        return this.phase === 'diving' || this.phase === 'swooping';
    }

    /** The claw can hurt it. */
    get vulnerable (): boolean
    {
        return this.phase === 'stuck';
    }

    /** Is the fight on (from the start until its last life is gone)? */
    get fighting (): boolean
    {
        return this.phase !== 'waiting' && this.phase !== 'beaten' && this.phase !== 'fleeing' && this.phase !== 'defeated';
    }

    /** Lives lost (the index into the per-life tuning). */
    get life (): number
    {
        return Math.max(0, Math.min(this.t.HP - 1, this.t.HP - this.hp));
    }

    /** The mark on the ground (the slam's and the swoop's spot), or null. */
    get mark (): Point | null
    {
        const p = this.phase;
        if (p === 'locked' || p === 'diving' || p === 'swoopLocked' || (p === 'swooping' && this.elapsedMs < this.t.SWOOP.SWOOP_MS * this.t.SWOOP.MARK_UNTIL))
            return { x: this.target.x, y: this.ground };
        return null;
    }

    /** Coming in from off the screen: the edge arrow points at it. */
    get comingIn (): boolean
    {
        return this.phase === 'departing' || this.phase === 'warning' || this.phase === 'swoopLocked';
    }

    /** A cone shows in its talons. */
    get carrying (): boolean
    {
        return this.phase === 'throwing' && this.conesLeft > 0 && (this.sinceDropMs >= this.t.THROW.REGRAB_MS || this.conesLeft === this.batch);
    }

    /** The cat walked into the arena: the fight starts at the difficulty's pace. */
    start (pace?: BossPace): void
    {
        if (this.phase !== 'waiting') return;
        if (pace) this.pace = pace;
        this.enter('circling');
    }

    /** Cones let go since the last call. */
    takeDrops (): ConeDrop[]
    {
        const d = this.drops;
        this.drops = [];
        return d;
    }

    /**
     * One step. `groundAt(x)` = the top of the ground under x (for a swoop aimed ahead of the cat); without it, the ground
     * under the cat. Returns the phase it entered this step, or null.
     */
    update (deltaMs: number, cat: BossCat, groundAt: (x: number) => number = () => cat.ground): OwlBossPhase | null
    {
        const T = this.t, S = T.SWOOP, s = deltaMs / 1000;
        this.elapsedMs += deltaMs;
        switch (this.phase) {
            case 'waiting':
            case 'beaten':
            case 'defeated':
                return null;
            case 'circling': {
                this.y = approachTo(this.y, this.arena.cruiseY, T.RISE_SPEED * s);
                this.x += this.dir * T.CIRCLE_SPEED * s;
                if (this.x <= this.arena.left + T.MARGIN) { this.x = this.arena.left + T.MARGIN; this.dir = 1; }
                if (this.x >= this.arena.right - T.MARGIN) { this.x = this.arena.right - T.MARGIN; this.dir = -1; }
                if (this.elapsedMs >= T.CIRCLE_MS[this.life] * this.pace.PAUSE) return this.begin(this.pattern[this.step % this.pattern.length], cat, groundAt);
                return null;
            }
            case 'returning': {
                const want = { x: this.clampX(this.x), y: this.arena.cruiseY };
                const d = Math.hypot(want.x - this.x, want.y - this.y), k = d > 0 ? Math.min(1, T.RETURN_SPEED * s / d) : 1;
                this.x += (want.x - this.x) * k;
                this.y += (want.y - this.y) * k;
                return k >= 1 ? this.enter('circling') : null;
            }
            // ── the slam ──
            case 'aiming': {
                // Over the cat quickly, then it hovers there following it (slower than the cat runs) for AIM_MS.
                this.y = approachTo(this.y, this.arena.cruiseY, T.RISE_SPEED * s);
                const want = this.clampX(cat.x), near = Math.abs(want - this.x) <= T.AIM_NEAR_PX;
                if (want !== this.x) this.dir = want > this.x ? 1 : -1;
                this.x = approachTo(this.x, want, (near ? T.AIM_SPEED : T.RETURN_SPEED) * s);
                if (near) this.hoverMs += deltaMs;
                if (this.hoverMs >= T.AIM_MS * this.pace.WARN || this.elapsedMs >= T.AIM_MAX_MS) {
                    this.target = { x: this.clampX(cat.x), y: cat.ground - T.FEET };
                    this.ground = cat.ground;
                    return this.enter('locked');
                }
                return null;
            }
            case 'locked':
                if (this.elapsedMs >= T.LOCK_MS * this.pace.WARN) {
                    this.from = { x: this.x, y: this.y };
                    if (this.target.x !== this.x) this.dir = this.target.x > this.x ? 1 : -1;
                    return this.enter('diving');
                }
                return null;
            case 'diving': {
                const k = Math.min(1, this.elapsedMs / T.DIVE_MS), e = k * k;       // speeding up all the way down
                this.x = this.from.x + (this.target.x - this.from.x) * e;
                this.y = this.from.y + (this.target.y - this.from.y) * e;
                return k < 1 ? null : this.enter('stuck');
            }
            case 'stuck':
                if (this.elapsedMs < (this.pace.STUCK_MS || T.STUCK_MS)) return null;
                this.step++;                                    // not used: its hits stay, the pattern goes on (and round)
                return this.enter('rising');
            case 'hurt':
                return this.elapsedMs >= T.HURT_MS ? this.enter('rising') : null;
            case 'rising':
                this.y = approachTo(this.y, this.arena.cruiseY, T.RISE_SPEED * s);
                return this.y > this.arena.cruiseY ? null : this.enter('circling');
            // ── the swoop ──
            case 'departing': {
                this.aimSwoop(cat, groundAt);
                const start = this.swoopStart();
                const d = Math.hypot(start.x - this.x, start.y - this.y), k = d > 0 ? Math.min(1, S.DEPART_SPEED * s / d) : 1;
                this.x += (start.x - this.x) * k;
                this.y += (start.y - this.y) * k;
                return k >= 1 || this.elapsedMs >= S.DEPART_MAX_MS ? this.enter('warning') : null;
            }
            case 'warning': {
                this.aimSwoop(cat, groundAt);
                const start = this.swoopStart();
                const d = Math.hypot(start.x - this.x, start.y - this.y), k = d > 0 ? Math.min(1, S.DEPART_SPEED * s / d) : 1;
                this.x += (start.x - this.x) * k;
                this.y += (start.y - this.y) * k;
                if (this.elapsedMs >= S.WARN_MS * this.pace.WARN) {
                    this.from = { x: this.x, y: this.y };
                    return this.enter('swoopLocked');
                }
                return null;
            }
            case 'swoopLocked': {
                const start = this.swoopStart(), k = ease(Math.min(1, this.elapsedMs / (S.LOCK_MS * this.pace.WARN)));
                this.x = this.from.x + (start.x - this.from.x) * k;
                this.y = this.from.y + (start.y - this.from.y) * k;
                return k >= 1 ? this.enter('swooping') : null;
            }
            case 'swooping': {
                const at = swoopAt(this.target, this.dir, this.elapsedMs / S.SWOOP_MS, S);
                this.x = at.x;
                this.y = at.y;
                if (this.elapsedMs < S.SWOOP_MS) return null;
                this.step++;
                if (this.pattern[this.step % this.pattern.length] === 'swoop-back') {
                    // Straight back from the side it flew out of.
                    this.attack = 'swoop-back';
                    this.dir = this.dir > 0 ? -1 : 1;
                    this.aimSwoop(cat, groundAt);
                    return this.enter('warning');
                }
                return this.enter('returning');
            }
            // ── the throw ──
            case 'throwing': {
                const Th = T.THROW;
                this.sinceDropMs += deltaMs;
                this.y = approachTo(this.y, this.arena.cruiseY, T.RISE_SPEED * s);
                const want = this.clampX(cat.x);
                if (want !== this.x) this.dir = want > this.x ? 1 : -1;
                this.x = approachTo(this.x, want, Th.SPEED * s);
                if (this.conesLeft > 0) {
                    const ready = this.elapsedMs >= Th.FIRST_MS * this.pace.WARN && this.sinceDropMs >= Th.EVERY_MS * this.pace.WARN;
                    if (ready && (Math.abs(this.x - cat.x) <= Th.NEAR_PX || this.sinceDropMs >= Th.MAX_WAIT_MS)) {
                        this.drops.push({ x: this.x, y: this.y + T.FEET });
                        this.conesLeft--;
                        this.sinceDropMs = 0;
                    }
                    return null;
                }
                if (this.sinceDropMs < Th.AFTER_MS) return null;
                this.step++;
                return this.enter('circling');
            }
            case 'fleeing': {
                const k = Math.min(1, this.elapsedMs / T.FLEE_MS);
                this.x = this.from.x + T.FLEE.dx * this.dir * k;
                this.y = this.from.y + T.FLEE.dy * k;
                return k >= 1 ? this.enter('defeated') : null;
            }
        }
    }

    /**
     * A claw hit: only while it is dazed. 'hit' = one more hit on this life, 'life' = that took a life (it flinches and
     * flies up; the next life's pattern starts), 'beaten' = its last life (it stays down for the finale); null = no hurt.
     */
    hit (): 'hit' | 'life' | 'beaten' | null
    {
        if (!this.vulnerable) return null;
        this.hits++;
        if (this.hits < this.t.HITS) return 'hit';
        this.hits = 0;
        this.hp--;
        this.step = 0;
        if (this.hp <= 0) {
            this.enter('beaten');
            return 'beaten';
        }
        this.enter('hurt');
        return 'life';
    }

    /** The finale: beaten, it flies off over the far side. */
    flee (): void
    {
        if (this.phase !== 'beaten') return;
        this.from = { x: this.x, y: this.y };
        this.dir = this.x < (this.arena.left + this.arena.right) / 2 ? 1 : -1;
        this.enter('fleeing');
    }

    /**
     * The cat died: back home, waiting, the life it is on whole again (hits 0) and its pattern from the start; the lives it
     * lost stay lost. A beaten owl stays beaten.
     */
    reset (): void
    {
        if (this.phase === 'beaten' || this.phase === 'fleeing' || this.phase === 'defeated') return;
        this.hits = 0;
        this.step = 0;
        this.x = this.home.x;
        this.y = this.home.y;
        this.dir = -1;
        this.conesLeft = 0;
        this.drops = [];
        this.enter('waiting');
    }

    private get pattern (): readonly OwlAttack[]
    {
        return this.t.PATTERNS[Math.min(this.life, this.t.PATTERNS.length - 1)];
    }

    private coneCount (): number
    {
        const C = this.t.THROW.COUNT, max = Math.max(C.MIN, Math.min(C.MAX, this.pace.CONES_MAX));
        return C.MIN + Math.min(max - C.MIN, Math.floor(this.random() * (max - C.MIN + 1)));
    }

    private begin (attack: OwlAttack, cat: BossCat, groundAt: (x: number) => number): OwlBossPhase
    {
        this.attack = attack === 'swoop-back' ? 'swoop' : attack;
        if (this.attack === 'slam') { this.hoverMs = 0; return this.enter('aiming'); }
        if (this.attack === 'throw') {
            this.conesLeft = this.batch = this.coneCount();
            this.sinceDropMs = 0;
            return this.enter('throwing');
        }
        // A swoop comes from the side it is on now.
        this.dir = this.x <= cat.x ? 1 : -1;
        this.aimSwoop(cat, groundAt);
        return this.enter('departing');
    }

    /** The swoop's spot: the cat's (ahead of it, on the lives that lead), its centre LOW_PX over the ground there. */
    private aimSwoop (cat: BossCat, groundAt: (x: number) => number): void
    {
        const S = this.t.SWOOP;
        let x = cat.x, ground = cat.ground;
        if (S.LEAD[this.life]) {
            const leadS = (S.LOCK_MS * this.pace.WARN + S.SWOOP_MS / 2) / 1000;
            x = aimPoint({ x: cat.x, y: 0, bottom: 0, vx: cat.vx, vy: 0, climbing: false }, leadS, S.MAX_LEAD_PX, () => 0).x;
            ground = groundAt(this.clampX(x));
        }
        x = this.clampX(x);
        this.target = { x, y: ground - S.LOW_PX };
        this.ground = ground;
    }

    private swoopStart (): Point
    {
        return swoopAt(this.target, this.dir, 0, this.t.SWOOP);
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

function ease (k: number): number
{
    return k * k * (3 - 2 * k);
}
