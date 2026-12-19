import { pingPong } from './path';

/**
 * An animal on the sled track (M16 step 7: a hare in the snow, a deer in the forest), without Phaser (unit-tested in
 * tests/unit/crosser.test.ts). Like the river's shore animals: it waits off the track until a sled would get to it in
 * `TRIGGER_S`, runs out onto the track (`ENTER_MS`) and then runs along it (since 2026-12-19, a moving obstacle; it
 * stood still before): first toward the sled, `gait.SPAN` px, and back, over and over (eased at the turns, `pingPong()`),
 * its feet on the ground under it. The sled jumps it; a meow it hears (ahead of the cat, within `HEAR_PX`) sends it off;
 * a sled riding into it is a crash (it is not hurt: it leaps away too). It is back where it waited when the cat respawns.
 */
export type CrosserPhase = 'waiting' | 'entering' | 'running' | 'fleeing' | 'gone';
export const CROSSER_KINDS = ['hare', 'deer'] as const;
export type CrosserKind = typeof CROSSER_KINDS[number];

export interface CrosserTuning
{
    /** s: it sets off when a sled would get to it this soon (reckoned at least MIN_SPEED fast). */
    TRIGGER_S: number;
    MIN_SPEED: number;
    /** ms out onto the track (it is in the way from halfway), ms leaping off. */
    ENTER_MS: number;
    FLEE_MS: number;
    /** px ahead of the cat's head it hears a meow (and BEHIND_PX behind it), px above and below. */
    HEAR_PX: number;
    HEAR_BEHIND_PX: number;
    HEAR_HALF_HEIGHT_PX: number;
}

/** Its body on the track (px). */
export interface CrosserSize { WIDTH: number; HEIGHT: number }
export interface CrosserBox { left: number; right: number; top: number; bottom: number }
/** How it runs along the track: px/s (along the way there and back, eased at the turns), px from where it came out. */
export interface CrosserGait { SPEED: number; SPAN: number }

export class Crosser
{
    phase: CrosserPhase = 'waiting';
    /** ms in the current phase. */
    phaseMs = 0;
    /** Scared off by a meow (true) or bumped by the sled (false); null until it leaves. */
    scared: boolean | null = null;
    /** Its middle on the track and the ground under it (its feet), now. */
    x: number;
    y: number;
    /** -1 running toward the sled (left), 1 back; 0 before it runs. */
    dir: -1 | 0 | 1 = 0;
    /** px run since it came out (there and back counts all the way). */
    private ranPx = 0;

    /**
     * @param home where it waits and comes out: its middle on the track, @param homeY the ground there (its feet),
     * @param groundAt the ground's y under any x on its way (flat at homeY if not given).
     */
    constructor (private readonly t: CrosserTuning, readonly kind: CrosserKind, private readonly size: CrosserSize, private readonly gait: CrosserGait,
        readonly home: number, readonly homeY: number, private readonly groundAt: (x: number) => number = () => homeY)
    {
        this.x = home;
        this.y = homeY;
    }

    /** 0..1 how far out onto the track it is (1 while running along it). */
    get out (): number
    {
        return this.phase === 'entering' ? Math.min(1, this.phaseMs / this.t.ENTER_MS) : this.phase === 'running' ? 1 : 0;
    }

    /** 0..1 how far into its leap off the track. */
    get fled (): number
    {
        return this.phase === 'fleeing' ? Math.min(1, this.phaseMs / this.t.FLEE_MS) : this.phase === 'gone' ? 1 : 0;
    }

    /** Its speed along the track now (px/s, negative = toward the sled), 0 unless running. */
    get vx (): number
    {
        if (this.phase !== 'running' || this.gait.SPAN <= 0) return 0;
        const d = 0.5, a = pingPong(this.ranPx - d, this.gait.SPAN).t, b = pingPong(this.ranPx + d, this.gait.SPAN).t;
        return -(b - a) / (2 * d) * this.gait.SPAN * this.gait.SPEED;
    }

    /** In the way: running along the track, or out onto it at least halfway. */
    get inTheWay (): boolean
    {
        return this.phase === 'running' || (this.phase === 'entering' && this.out >= 0.5);
    }

    /** Does a sled whose front is at `front`, riding at `vx`, send it out now? */
    triggers (front: number, vx: number): boolean
    {
        const dist = this.home - this.size.WIDTH / 2 - front;
        return this.phase === 'waiting' && dist >= 0 && dist <= Math.max(vx, this.t.MIN_SPEED) * this.t.TRIGGER_S;
    }

    /** Out onto the track. */
    start (): void
    {
        if (this.phase === 'waiting') this.enter('entering');
    }

    /** Advances time; returns every phase entered (in order). */
    update (dtS: number): CrosserPhase[]
    {
        if (this.phase === 'waiting' || this.phase === 'gone') return [];
        this.phaseMs += dtS * 1000;
        const out: CrosserPhase[] = [];
        if (this.phase === 'running') this.run(dtS * this.gait.SPEED);
        if (this.phase === 'entering' && this.phaseMs >= this.t.ENTER_MS) {
            out.push(this.enter('running', this.phaseMs - this.t.ENTER_MS));
            this.run(this.phaseMs / 1000 * this.gait.SPEED);
        }
        if (this.phase === 'fleeing' && this.phaseMs >= this.t.FLEE_MS) out.push(this.enter('gone'));
        return out;
    }

    /** Does a meow from the cat's head at (x, y), facing `dir`, reach it? */
    hears (head: { x: number; y: number }, dir: 1 | -1): boolean
    {
        if (this.phase !== 'entering' && this.phase !== 'running') return false;
        const ahead = (this.x - head.x) * dir;
        const midY = this.y - this.size.HEIGHT / 2;
        return ahead >= -this.t.HEAR_BEHIND_PX && ahead <= this.t.HEAR_PX && Math.abs(midY - head.y) <= this.t.HEAR_HALF_HEIGHT_PX;
    }

    /** Off it goes: scared by a meow, or bumped by the sled. False if it was not on the track. */
    leave (scared: boolean): boolean
    {
        if (this.phase !== 'entering' && this.phase !== 'running') return false;
        this.scared = scared;
        this.dir = 0;
        this.enter('fleeing');
        return true;
    }

    /** Its body while in the way, else null. */
    box (): CrosserBox | null
    {
        if (!this.inTheWay) return null;
        const half = this.size.WIDTH / 2;
        return { left: this.x - half, right: this.x + half, top: this.y - this.size.HEIGHT, bottom: this.y };
    }

    /** Does a sled's box (minus `inset` px all round, grazing is fine) run into it? */
    hits (b: CrosserBox, inset: number): boolean
    {
        const s = this.box();
        return s !== null && b.left + inset < s.right && b.right - inset > s.left && b.top + inset < s.bottom && b.bottom - inset > s.top;
    }

    /** Waiting off the track again (the cat respawned). */
    reset (): void
    {
        this.phase = 'waiting';
        this.phaseMs = 0;
        this.scared = null;
        this.ranPx = 0;
        this.dir = 0;
        this.x = this.home;
        this.y = this.homeY;
    }

    /** `px` further along its way (there and back): where it is and which way it runs. */
    private run (px: number): void
    {
        this.ranPx += px;
        const p = pingPong(this.ranPx, this.gait.SPAN);
        this.x = this.home - p.t * this.gait.SPAN;
        this.dir = p.dir === 1 ? -1 : 1;
        this.y = this.groundAt(this.x);
    }

    private enter (phase: CrosserPhase, carryMs = 0): CrosserPhase
    {
        this.phase = phase;
        this.phaseMs = carryMs;
        return phase;
    }
}
