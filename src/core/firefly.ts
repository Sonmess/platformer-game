/**
 * The firefly of the deep woods (M14 step 4, ADR 0020): it flies after the cat and lights the way. Pure, so it is
 * unit-tested in Node; src/entities/Firefly.ts draws it and Game gives its light to the dark.
 *
 * - Follows a spot a little ahead of and above the cat on a critically damped spring (the exact solution, so it is the same
 *   at any frame rate), weaving on a slow figure while it flies: it lags while the cat runs and catches up when it stops.
 * - `flash()` (the cat's meow): the light swells to FLASH.SCALE quickly, holds, and eases back.
 * - Scouting: once the cat has stood still for SCOUT.IDLE_MS near the start of a path (Tiled polyline), it flies the
 *   path out, hovers at its end, flies back and comes home. The cat moving calls it home at once; it scouts again only
 *   after the cat has moved.
 * - `douse()` (a toad's tongue caught it, M14 step 6): dark for DOUSE.DARK_MS (no light, no flash, no scouting), then
 *   its light comes back over DOUSE.RELIGHT_MS.
 * - `catchAt()` (M14 step 10): caught in the web at the night's start, it hangs there struggling with a little light
 *   (CAUGHT.LIGHT_SHARE of its own), no flash, no scouting, until `free()`; then it follows the cat as ever.
 * - `stun()` (M14 step 11, the toad of the scene in the middle of the night): dark like a douse, but until `wake()`, and a
 *   respawn does not bring its light back; a toad's douse meanwhile changes nothing.
 * - `perchAt()` (the night's end): it flies to a spot (the boat's lantern) and stays there, lit.
 */

export interface Point { x: number; y: number }

export type FireflyPhase = 'following' | 'out' | 'hover' | 'back' | 'caught' | 'perched' | 'leaving' | 'gone';

/** What the firefly needs to know of the cat each frame. */
export interface CatView
{
    x: number;
    y: number;
    dir: 1 | -1;
    /** Standing (on the ground, not moving, in control): may send the firefly scouting. */
    still: boolean;
}

export interface FireflyTuning
{
    FOLLOW: { AHEAD_PX: number; ABOVE_PX: number; OMEGA: number };
    WEAVE: { X_PX: number; Y_PX: number; X_PERIOD_MS: number; Y_PERIOD_MS: number };
    LIGHT: { RADIUS_PX: number; PULSE: number; PULSE_PERIOD_MS: number };
    FLASH: { SCALE: number; RISE_MS: number; HOLD_MS: number; FALL_MS: number };
    SCOUT: { IDLE_MS: number; REACH_PX: number; SPEED_PX_S: number; HOVER_MS: number };
    DOUSE: { DARK_MS: number; RELIGHT_MS: number };
    CAUGHT: { LIGHT_SHARE: number; STRUGGLE_PX: number; STRUGGLE_MS: number };
    /** Flying home to its swarm (the hill's foot, M15): this long, slower than it follows, fading out on the way. */
    LEAVE: { MS: number; OMEGA: number; FADE_FROM: number };
}

/** A firefly's path: its points and their running length. */
export class FlightPath
{
    readonly length: number;
    private readonly at: number[];

    constructor (readonly points: readonly Point[])
    {
        this.at = [0];
        for (let i = 1; i < points.length; i++) {
            this.at.push(this.at[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
        }
        this.length = this.at[this.at.length - 1];
    }

    get start (): Point { return this.points[0]; }

    /** The point `s` px along the path (clamped to its ends). */
    pointAt (s: number): Point
    {
        const p = this.points;
        if (p.length === 1 || s <= 0) return { ...p[0] };
        if (s >= this.length) return { ...p[p.length - 1] };
        let i = 1;
        while (this.at[i] < s) i++;
        const t = (s - this.at[i - 1]) / (this.at[i] - this.at[i - 1] || 1);
        return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, y: p[i - 1].y + (p[i].y - p[i - 1].y) * t };
    }
}

/** Critically damped spring toward `target` (exact for a target that holds still over `dt`): new position and speed. */
export function springStep (pos: number, vel: number, target: number, omega: number, dtS: number): [number, number]
{
    const x0 = pos - target, e = Math.exp(-omega * dtS), k = (vel + omega * x0) * dtS;
    return [target + (x0 + k) * e, (vel - omega * k) * e];
}

/** How much bigger the light is `ms` into a flash (1 = not flashing): quick rise, hold, smooth fall. */
export function flashScale (ms: number, f: FireflyTuning['FLASH']): number
{
    if (ms < 0) return 1;
    const smooth = (t: number) => t * t * (3 - 2 * t);
    if (ms < f.RISE_MS) return 1 + (f.SCALE - 1) * smooth(ms / f.RISE_MS);
    if (ms < f.RISE_MS + f.HOLD_MS) return f.SCALE;
    const fall = (ms - f.RISE_MS - f.HOLD_MS) / f.FALL_MS;
    return fall >= 1 ? 1 : 1 + (f.SCALE - 1) * (1 - smooth(fall));
}

/** The path whose start is nearest to (x, y) within `reach` px, or -1. */
export function pathNear (paths: readonly FlightPath[], x: number, y: number, reach: number): number
{
    let best = -1, bestD = reach;
    paths.forEach((p, i) => {
        const d = Math.hypot(p.start.x - x, p.start.y - y);
        if (d <= bestD) { best = i; bestD = d; }
    });
    return best;
}

export class Firefly
{
    x: number;
    y: number;
    phase: FireflyPhase = 'following';
    /** The path being scouted (index into `paths`), or -1. */
    path = -1;
    private vx = 0;
    private vy = 0;
    private ms = 0;
    private flashMs = -1;
    private stillMs = 0;
    /** May scout (the cat has moved since the last scouting). */
    private armed = true;
    private along = 0;
    private hoverMs = 0;
    /** Dark (doused) for this long yet; then `litMs` counts the light coming back. */
    private darkMs = 0;
    private litMs = Infinity;
    /** Where it hangs in the web, or null (free). */
    private web: Point | null = null;
    /** Stunned: dark until `wake()`. */
    private stunned = false;
    /** Where it sits for good (the lantern), or null. */
    private perch: Point | null = null;
    /** Where it flies off to (home to its swarm), and how long it has been on its way. */
    private away: Point | null = null;
    private leaveMs = 0;

    constructor (cat: CatView, private readonly paths: readonly FlightPath[], private readonly t: FireflyTuning)
    {
        const home = this.home(cat);
        this.x = home.x;
        this.y = home.y;
    }

    /** The spot it follows: ahead of and above the cat, without the weave. */
    home (cat: CatView): Point
    {
        return { x: cat.x + cat.dir * this.t.FOLLOW.AHEAD_PX, y: cat.y - this.t.FOLLOW.ABOVE_PX };
    }

    /** Caught in the web: it hangs there until `free()`. */
    get caught (): boolean
    {
        return this.web !== null;
    }

    /** Stunned by the toad of the scene: dark until `wake()`. */
    get stunnedNow (): boolean
    {
        return this.stunned;
    }

    /** Flown home: not drawn, no light, nothing more to do (M15). */
    get gone (): boolean
    {
        return this.phase === 'gone';
    }

    /** How much of it is still seen (1 … 0 as it flies off home and fades, M15). */
    get fade (): number
    {
        if (this.phase === 'gone') return 0;
        if (this.phase !== 'leaving') return 1;
        const L = this.t.LEAVE, t = (this.leaveMs / L.MS - L.FADE_FROM) / (1 - L.FADE_FROM);
        return 1 - Math.min(1, Math.max(0, t));
    }

    get flashing (): boolean
    {
        return this.flashMs >= 0;
    }

    /** Doused by a toad: no light until it relights. */
    get dark (): boolean
    {
        return this.darkMs > 0;
    }

    /** How much of its light it has (0 dark … 1), eased back in after a douse. */
    get lightShare (): number
    {
        if (this.darkMs > 0) return 0;
        const t = Math.min(1, this.litMs / this.t.DOUSE.RELIGHT_MS);
        return t * t * (3 - 2 * t);
    }

    /** The radius of its light now: the pulse times the flash, times what it has of its light. */
    get radius (): number
    {
        const L = this.t.LIGHT;
        const pulse = 1 + L.PULSE * Math.sin(2 * Math.PI * this.ms / L.PULSE_PERIOD_MS);
        if (this.web) return L.RADIUS_PX * this.t.CAUGHT.LIGHT_SHARE * pulse;
        return L.RADIUS_PX * pulse * flashScale(this.flashMs, this.t.FLASH) * this.lightShare * this.fade;
    }

    /** The cat meowed: the light swells (again from the start if it was already flashing). Not while it is dark. */
    flash (): boolean
    {
        if (this.dark || this.web || this.perch || this.away) return false;
        this.flashMs = 0;
        return true;
    }

    /** A toad's tongue caught it: dark for a while (a scouting trip ends, it flies back to the cat). */
    douse (): void
    {
        if (this.web || this.stunned) return;
        this.darkMs = this.t.DOUSE.DARK_MS;
        this.flashMs = -1;
        if (this.phase !== 'following') this.goHome();
    }

    /** Caught in the web at `at`: it hangs there, a little light, until `free()`. */
    catchAt (at: Point): void
    {
        this.snapTo({ x: at.x, y: at.y + this.t.FOLLOW.ABOVE_PX, dir: 1, still: false });
        this.web = { ...at };
        this.phase = 'caught';
        this.x = at.x;
        this.y = at.y;
    }

    /** Out of the web: it follows the cat from where it hung. False if it was not caught. */
    free (): boolean
    {
        if (!this.web) return false;
        this.web = null;
        this.phase = 'following';
        this.vx = this.vy = 0;
        this.armed = false;         // it flies to the cat first; scouting only after the cat has moved
        return true;
    }

    /** Stunned (the scene's toad): dark until `wake()`, through respawns too. */
    stun (): void
    {
        if (this.web) return;
        this.stunned = true;
        this.darkMs = Infinity;
        this.litMs = Infinity;
        this.flashMs = -1;
        if (this.phase !== 'following') this.goHome();
    }

    /** Out of the stun: its light comes back (`update()` says 'relight'). False if it was not stunned. */
    wake (): boolean
    {
        if (!this.stunned) return false;
        this.stunned = false;
        this.darkMs = Number.MIN_VALUE;     // the next update relights it
        return true;
    }

    /** It flies to `at` and stays there, lit (the boat's lantern at the night's end). */
    perchAt (at: Point): void
    {
        this.web = null;
        this.stunned = false;
        if (this.darkMs > 0) this.darkMs = Number.MIN_VALUE;
        this.perch = { ...at };
        this.phase = 'perched';
        this.path = -1;
    }

    /** Off its perch (the boat's lantern at the hill's foot, M15): it flies to the cat and follows it. False if not perched. */
    unperch (): boolean
    {
        if (!this.perch) return false;
        this.perch = null;
        this.phase = 'following';
        this.armed = false;
        return true;
    }

    /**
     * Home to its swarm (M15): it flies off toward `to`, fading, and is gone for good after LEAVE.MS. `skipped` (a skipped
     * scene, or a level started without it): gone at once.
     */
    leave (to: Point, skipped = false): void
    {
        this.web = null;
        this.perch = null;
        this.stunned = false;
        this.away = { ...to };
        this.path = -1;
        this.flashMs = -1;
        this.leaveMs = skipped ? this.t.LEAVE.MS : 0;
        this.phase = skipped ? 'gone' : 'leaving';
        if (skipped) { this.x = to.x; this.y = to.y; }
    }

    /** Back by the cat at once, following (a respawn). Still caught in the web, it stays there; stunned, it stays dark. */
    snapTo (cat: CatView): void
    {
        if (this.web || this.perch || this.away) return;
        const home = this.home(cat);
        this.x = home.x;
        this.y = home.y;
        this.vx = this.vy = 0;
        this.phase = 'following';
        this.path = -1;
        this.stillMs = 0;
        this.armed = true;
        if (!this.stunned) {
            this.darkMs = 0;
            this.litMs = Infinity;
        }
        this.flashMs = -1;
    }

    /**
     * Advances it; returns 'scout' when it sets off along a path, 'home' when it turns back to the cat, 'relight' when its
     * light starts to come back after a douse, else null.
     */
    update (deltaMs: number, cat: CatView): 'scout' | 'home' | 'relight' | null
    {
        this.ms += deltaMs;
        if (this.web) {
            // Struggling in the web: a twitch to one side, then the other.
            const C = this.t.CAUGHT, side = Math.floor(this.ms / C.STRUGGLE_MS) % 4;
            this.x = this.web.x + (side === 1 ? C.STRUGGLE_PX : side === 3 ? -C.STRUGGLE_PX : 0);
            this.y = this.web.y;
            return null;
        }
        let relit = false;
        if (this.darkMs > 0) {
            this.darkMs = Math.max(0, this.darkMs - deltaMs);
            if (this.darkMs === 0) { this.litMs = 0; relit = true; }
        } else {
            this.litMs += deltaMs;
        }
        if (this.flashMs >= 0) {
            this.flashMs += deltaMs;
            const f = this.t.FLASH;
            if (this.flashMs >= f.RISE_MS + f.HOLD_MS + f.FALL_MS) this.flashMs = -1;
        }
        let event: 'scout' | 'home' | 'relight' | null = relit ? 'relight' : null;
        if (this.away) {
            // Flying home (M15): a slow spring toward the far spot, then gone.
            if (this.phase === 'gone') return null;
            this.leaveMs += deltaMs;
            const dt = deltaMs / 1000;
            [this.x, this.vx] = springStep(this.x, this.vx, this.away.x, this.t.LEAVE.OMEGA, dt);
            [this.y, this.vy] = springStep(this.y, this.vy, this.away.y, this.t.LEAVE.OMEGA, dt);
            if (this.leaveMs >= this.t.LEAVE.MS) this.phase = 'gone';
            return event;
        }
        if (this.perch) {
            // Sitting on its spot: it flies there and stays, no weave, no scouting.
            const dt = deltaMs / 1000;
            [this.x, this.vx] = springStep(this.x, this.vx, this.perch.x, this.t.FOLLOW.OMEGA, dt);
            [this.y, this.vy] = springStep(this.y, this.vy, this.perch.y, this.t.FOLLOW.OMEGA, dt);
            return event;
        }
        if (!cat.still) {
            this.stillMs = 0;
            this.armed = true;
            if (this.phase !== 'following') event = this.goHome();
        } else {
            this.stillMs += deltaMs;
        }

        const S = this.t.SCOUT, step = S.SPEED_PX_S * deltaMs / 1000;
        if (this.phase === 'following' && this.armed && !this.dark && this.stillMs >= S.IDLE_MS) {
            const i = pathNear(this.paths, cat.x, cat.y, S.REACH_PX);
            if (i >= 0) {
                this.phase = 'out';
                this.path = i;
                this.along = 0;
                this.armed = false;
                event = 'scout';
            }
        } else if (this.phase === 'out') {
            this.along = Math.min(this.paths[this.path].length, this.along + step);
            if (this.along >= this.paths[this.path].length) { this.phase = 'hover'; this.hoverMs = 0; }
        } else if (this.phase === 'hover') {
            this.hoverMs += deltaMs;
            if (this.hoverMs >= S.HOVER_MS) this.phase = 'back';
        } else if (this.phase === 'back') {
            this.along = Math.max(0, this.along - step);
            if (this.along <= 0) event = this.goHome();
        }

        const target = this.phase === 'following' ? this.home(cat) : this.paths[this.path].pointAt(this.along);
        const W = this.t.WEAVE, dt = deltaMs / 1000;
        const tx = target.x + W.X_PX * Math.sin(2 * Math.PI * this.ms / W.X_PERIOD_MS);
        const ty = target.y + W.Y_PX * Math.sin(2 * Math.PI * this.ms / W.Y_PERIOD_MS);
        [this.x, this.vx] = springStep(this.x, this.vx, tx, this.t.FOLLOW.OMEGA, dt);
        [this.y, this.vy] = springStep(this.y, this.vy, ty, this.t.FOLLOW.OMEGA, dt);
        return event;
    }

    private goHome (): 'home'
    {
        this.phase = 'following';
        this.path = -1;
        return 'home';
    }
}
