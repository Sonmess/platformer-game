/**
 * The owl attacking from afar on the hill (M15 step 4, ADR 0021): pure logic, no Phaser. While the cat is in an open
 * stretch (Tiled `owl-sky`), the owl circles high in the background; after a pause it warns (a hoot) and keeps aiming at
 * where the cat will be when it strikes, then locks that spot and swoops through it fast, down and out again, and flies
 * off to rest. Running on is what gets the cat hit; stopping, turning back or jumping off a vine after the lock is the
 * way out, and so is a meow while it warns or aims (it hears it from anywhere): it gives up and stays away longer. Too
 * late once it swoops. Positions are the owl's centre in world px; y points down.
 * Cover (step 5): at the lock it checks its line of attack, straight from where the swoop starts to the target; terrain
 * (a ledge, an overhang, a wall behind the cat) or a tree crown (Tiled `cover`) across it, and it gives up (pulls up,
 * screeches). While it warns and aims, an arrow at the view's edge shows where it will come from (`edgeArrow()`).
 * Reworked 2026-12-22 (playtest: it looked about to come, then vanished) on the model of the dawn boss's swoop
 * (src/core/owlBoss.ts): after the pause it picks its side (behind the cat, else the other side, else it keeps circling:
 * a cat under cover is not attacked at all), hoots and flies up off the screen to where its swoop starts (departing),
 * and waits there aiming, the arrow pointing at the owl itself (warning); then the spot locks and it swoops through it.
 * The side never changes during an attack. At the lock the line is checked again (the cat ran under cover in time: it
 * gives up, pulling away with the arrow on it, never vanishing on the spot); once locked it comes even if the cat runs out
 * of the open stretch.
 */
export type OwlStrikePhase = 'away' | 'circling' | 'departing' | 'warning' | 'locked' | 'swooping' | 'leaving' | 'resting';

export interface Point
{
    x: number;
    y: number;
}

export interface OwlStrikeTuning
{
    PAUSE_MS: number;           // circling before each attack (while the cat stays in the open)
    DEPART_SPEED: number;       // px/s: up and off the screen to where its swoop starts (and after it while it aims)
    DEPART_MAX_MS: number;      // never longer (then it warns from where it got to)
    WARN_MS: number;            // off the screen at the swoop's start, aiming, following the cat (the edge arrow)
    LOCK_MS: number;            // the spot is fixed: the time to get out of the way
    SWOOP_MS: number;           // down through the spot and out again
    LEAVE_MS: number;           // flying off after a swoop (or giving up)
    REST_MS: number;            // away before it circles again
    SCARED_MS: number;          // away after a meow scared it (longer than REST_MS)
    RESPAWN_MS: number;         // away after the cat comes back at a checkpoint
    /** The swoop: from DX behind and DY above the spot, through it, to DX past it and DY above. */
    SWOOP: { DX: number; DY: number };
    /** Flying off: this far on and up from where it was. */
    LEAVE: { DX: number; DY: number };
    /** Circling in the background: an ellipse around the top middle of the view. */
    CIRCLE: { RADIUS_X: number; RADIUS_Y: number; TOP_PX: number; PERIOD_MS: number };
    /** It never aims further ahead of the cat than this. */
    MAX_LEAD_PX: number;
    /** Its body while it swoops (centred). */
    HIT: { WIDTH: number; HEIGHT: number };
    /** A hit test along the swoop every this many px (a long frame does not let it fly through the cat). */
    SWEEP_STEP_PX: number;
}

/** What the owl sees of the cat (its hitbox). */
export interface StrikeCat
{
    x: number;
    y: number;
    bottom: number;
    vx: number;
    vy: number;
    climbing: boolean;
}

export interface Box
{
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface StrikeInput
{
    /** The cat is in an open stretch and can be attacked (not in a scene, not down, not just back). */
    active: boolean;
    /** Where the cat will be when a swoop locked now strikes (`aimPoint()`). */
    aim: Point;
    /** The way the cat faces: the owl comes from behind it. */
    facing: 1 | -1;
    /** The camera's view in world px (it circles in it). */
    view: Box;
    /** Is the straight line from `from` to `to` free of terrain and cover (`lineClear()`)? Checked before it sets off and at the lock; none = free. */
    clear?: (from: Point, to: Point) => boolean;
    /** The cat cannot be attacked at all now (down, in a scene, the level over): even a locked swoop is called off. */
    busy?: boolean;
}

/** Where the arrow at the view's edge stands (in view px, from its top-left) and which edge; null while the point is in view. */
export interface EdgeArrow
{
    x: number;
    y: number;
    /** Pointing toward the owl, in radians (0 = right, π/2 = down). */
    angle: number;
    side: 'left' | 'right' | 'top' | 'bottom';
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ease = (t: number) => t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);

/**
 * Where the cat will be `leadS` from now (at most `maxLeadPx` away): climbing, up or down the vine; else as far on as it
 * runs, on the surface under that spot (`surfaceBelow(x, fromY)` = the top of the first solid tile at or below fromY).
 */
export function aimPoint (cat: StrikeCat, leadS: number, maxLeadPx: number, surfaceBelow: (x: number, fromY: number) => number): Point
{
    const half = cat.bottom - cat.y;
    if (cat.climbing) return { x: cat.x, y: cat.y + clamp(cat.vy * leadS, -maxLeadPx, maxLeadPx) };
    const x = cat.x + clamp(cat.vx * leadS, -maxLeadPx, maxLeadPx);
    return { x, y: surfaceBelow(x, cat.bottom) - half };
}

/** The owl on its swoop at `t` (0..1) through `target`, flying `dir`: lowest (at the target) halfway. */
export function swoopAt (target: Point, dir: 1 | -1, t: number, s: { DX: number; DY: number }): Point
{
    const u = 2 * clamp(t, 0, 1) - 1;
    return { x: target.x + dir * s.DX * u, y: target.y - s.DY * u * u };
}

/**
 * Is the straight line from `from` to `to` free? Sampled every `stepPx`: `solidAt(x, y)` = terrain there; `covers` =
 * boxes the owl cannot see through (tree crowns).
 */
export function lineClear (from: Point, to: Point, solidAt: (x: number, y: number) => boolean, covers: readonly Box[], stepPx: number): boolean
{
    const dx = to.x - from.x, dy = to.y - from.y;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / stepPx));
    for (let i = 0; i <= n; i++) {
        const x = from.x + dx * i / n, y = from.y + dy * i / n;
        if (solidAt(x, y)) return false;
        if (covers.some(c => x >= c.x && x <= c.x + c.width && y >= c.y && y <= c.y + c.height)) return false;
    }
    return true;
}

/**
 * The arrow showing where something outside the view is: on the edge (inset by `inset`, the top one by `insetTop`, under
 * the HUD's row) where the line from the view's centre toward `at` leaves it, pointing toward `at`. Null while `at` is
 * inside the view inset by `inset` all round (seen anyway).
 */
export function edgeArrow (at: Point, view: Box, inset: number, insetTop = inset): EdgeArrow | null
{
    const cx = view.x + view.width / 2, cy = view.y + view.height / 2;
    const hw = view.width / 2 - inset, hh = view.height / 2 - inset;
    const dx = at.x - cx, dy = at.y - cy;
    if (Math.abs(dx) <= hw && Math.abs(dy) <= hh) return null;
    const up = view.height / 2 - insetTop;
    const kx = dx !== 0 ? hw / Math.abs(dx) : Infinity, ky = dy !== 0 ? (dy < 0 ? up : hh) / Math.abs(dy) : Infinity;
    const k = Math.min(kx, ky);
    const side = kx <= ky ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'top' : 'bottom');
    return { x: view.width / 2 + dx * k, y: view.height / 2 + dy * k, angle: Math.atan2(dy, dx), side };
}

/** How the owl looks now (M15 step 6): which frame of the side owl, how big, in front of the terrain or behind it. */
export interface StrikeLook
{
    /** null = not drawn. */
    frame: 'far' | 'fly' | 'swoop' | 'scared' | null;
    scale: number;
    /** In front of the terrain and the cat (else behind the terrain, far off). */
    front: boolean;
    alpha: number;
}

export interface StrikeLookTuning
{
    FAR: { SCALE: number; ALPHA: number };
    NEAR: { SCALE: number };
    /** Departing: it grows from FAR to NEAR over this long, flapping up out of the view. */
    GROW_MS: number;
}

/**
 * Far off while it circles (the silhouette, small, behind the terrain); it grows to its full size as it flies up off the
 * screen (departing), waits there flapping (warning, locked: seen only if the view reaches that high; the edge arrow
 * shows it), swoops with its talons out, and flies off flapping (ruffled after giving up or a scare), fading.
 */
export function strikeLook (o: { phase: OwlStrikePhase; elapsedMs: number; gaveUp: boolean; scared?: boolean }, t: { LEAVE_MS: number }, L: StrikeLookTuning): StrikeLook
{
    switch (o.phase) {
        case 'away':
        case 'resting':
            return { frame: null, scale: L.FAR.SCALE, front: false, alpha: 0 };
        case 'circling':
            return { frame: 'far', scale: L.FAR.SCALE, front: false, alpha: L.FAR.ALPHA };
        case 'departing': {
            const k = Math.min(1, o.elapsedMs / L.GROW_MS);
            return { frame: 'fly', scale: L.FAR.SCALE + (L.NEAR.SCALE - L.FAR.SCALE) * k, front: false, alpha: L.FAR.ALPHA + (1 - L.FAR.ALPHA) * k };
        }
        case 'warning':
        case 'locked':
            return { frame: 'fly', scale: L.NEAR.SCALE, front: true, alpha: 1 };
        case 'swooping':
            return { frame: 'swoop', scale: L.NEAR.SCALE, front: true, alpha: 1 };
        case 'leaving':
            return { frame: o.gaveUp || o.scared ? 'scared' : 'fly', scale: L.NEAR.SCALE, front: true, alpha: Math.min(1, 2 * (1 - Math.min(1, o.elapsedMs / t.LEAVE_MS))) };
    }
}

/** Does the owl's body (`hit`, centred on `at`) overlap the box? */
export function strikes (at: Point, hit: { WIDTH: number; HEIGHT: number }, box: Box): boolean
{
    return Math.abs(at.x - (box.x + box.width / 2)) < (hit.WIDTH + box.width) / 2
        && Math.abs(at.y - (box.y + box.height / 2)) < (hit.HEIGHT + box.height) / 2;
}

export class OwlStrike
{
    phase: OwlStrikePhase = 'away';
    x = 0;
    y = 0;
    /** Where it aims (warning) or strikes (locked, swooping): the cat's centre then. */
    target: Point = { x: 0, y: 0 };
    /** The way it swoops: 1 right, -1 left. */
    dir: 1 | -1 = 1;
    elapsedMs = 0;
    /** The last meow scared it off (it rests SCARED_MS). */
    scared = false;
    /** This swoop hit the cat. */
    struck = false;
    /** The last attack was given up at the lock: the cat was under cover. */
    gaveUp = false;
    /** Where it was at the start of the step (the hit test sweeps from there). */
    prev: Point = { x: 0, y: 0 };
    /** This attack got as far as the swoop (its leaving is then not shown by the edge arrow). */
    swooped = false;
    private from: Point = { x: 0, y: 0 };
    private restMs = 0;
    private circleMs = 0;

    constructor (private readonly t: OwlStrikeTuning) {}

    /** From the lock until it strikes: how far ahead it aims. */
    get leadS (): number
    {
        return (this.t.LOCK_MS + this.t.SWOOP_MS / 2) / 1000;
    }

    /** It can hurt the cat (only while swooping). */
    get harmful (): boolean
    {
        return this.phase === 'swooping';
    }

    /** It is in the sky (drawn). */
    get shown (): boolean
    {
        return this.phase !== 'away' && this.phase !== 'resting';
    }

    /** Its mark is on the target. */
    get marking (): boolean
    {
        return this.phase === 'warning' || this.phase === 'locked' || this.phase === 'swooping';
    }

    /** An attack is under way (it set off; not yet swooping): a meow still scares it. */
    get attacking (): boolean
    {
        return this.phase === 'departing' || this.phase === 'warning' || this.phase === 'locked';
    }

    /**
     * Where the owl itself is while an attack is on (departing, warning, locked, the swoop's way in) and while it pulls away
     * from one it called off (given up, scared, the cat gone): the edge arrow points at it whenever it is off the view. Null
     * otherwise (circling: in view; the swoop's way out; leaving after a swoop).
     */
    get comingFrom (): Point | null
    {
        const comingIn = this.phase === 'swooping' && this.elapsedMs < this.t.SWOOP_MS / 2;
        if (this.attacking || comingIn || (this.phase === 'leaving' && !this.swooped)) return { x: this.x, y: this.y };
        return null;
    }

    /** A meow: from the moment it sets off until the lock is over, it gives up and stays away SCARED_MS. Too late once it swoops. */
    scare (): boolean
    {
        if (!this.attacking) return false;
        this.scared = true;
        this.enter('leaving');
        return true;
    }

    /** The swoop got the cat (Game hurt it). */
    hitCat (): void
    {
        this.struck = true;
    }

    /** The cat came back at a checkpoint: away for RESPAWN_MS, then circling again. */
    reset (): void
    {
        this.scared = false;
        this.enter('resting');
        this.restMs = this.t.RESPAWN_MS;
    }

    /** Returns the phase it entered this step, or null. */
    update (deltaMs: number, input: StrikeInput): OwlStrikePhase | null
    {
        const T = this.t;
        this.elapsedMs += deltaMs;
        this.prev = { x: this.x, y: this.y };
        switch (this.phase) {
            case 'away':
                return input.active ? this.enter('circling', input.view) : null;
            case 'circling':
                if (!input.active) return this.enter('away');
                this.circle(deltaMs, input.view);
                if (this.elapsedMs >= T.PAUSE_MS) {
                    // Its side: from behind the cat if that line of attack is free, else from the front; under cover from
                    // both, it keeps circling (and looks again next step) instead of setting off and giving up.
                    const dir = this.side(input);
                    if (dir === null) return null;
                    this.target = { ...input.aim };
                    this.dir = dir;
                    this.gaveUp = false;
                    this.swooped = false;
                    return this.enter('departing');
                }
                return null;
            case 'departing':
            case 'warning': {
                if (!input.active) return this.enter('leaving');
                this.target = { ...input.aim };
                // Toward the swoop's start (it moves with the target), at most DEPART_SPEED.
                const start = swoopAt(this.target, this.dir, 0, T.SWOOP);
                const d = Math.hypot(start.x - this.x, start.y - this.y), k = d > 0 ? Math.min(1, T.DEPART_SPEED * deltaMs / 1000 / d) : 1;
                this.x += (start.x - this.x) * k;
                this.y += (start.y - this.y) * k;
                if (this.phase === 'departing') return k >= 1 || this.elapsedMs >= T.DEPART_MAX_MS ? this.enter('warning') : null;
                if (this.elapsedMs >= T.WARN_MS) {
                    // The cat got under cover in time (terrain or a crown across its line of attack): it gives up.
                    if (input.clear && !input.clear(start, this.target)) {
                        this.gaveUp = true;
                        return this.enter('leaving');
                    }
                    this.from = { x: this.x, y: this.y };
                    return this.enter('locked');
                }
                return null;
            }
            case 'locked': {
                if (input.busy) return this.enter('leaving');
                const start = swoopAt(this.target, this.dir, 0, T.SWOOP), k = ease(Math.min(1, this.elapsedMs / T.LOCK_MS));
                this.x = this.from.x + (start.x - this.from.x) * k;
                this.y = this.from.y + (start.y - this.from.y) * k;
                if (this.elapsedMs >= T.LOCK_MS) {
                    this.struck = false;
                    this.swooped = true;
                    this.x = start.x;
                    this.y = start.y;
                    this.prev = { ...start };
                    return this.enter('swooping');
                }
                return null;
            }
            case 'swooping': {
                const at = swoopAt(this.target, this.dir, this.elapsedMs / T.SWOOP_MS, T.SWOOP);
                this.x = at.x;
                this.y = at.y;
                return this.elapsedMs >= T.SWOOP_MS ? this.enter('leaving') : null;
            }
            case 'leaving': {
                const k = Math.min(1, this.elapsedMs / T.LEAVE_MS);
                this.x = this.from.x + this.dir * T.LEAVE.DX * k;
                this.y = this.from.y - T.LEAVE.DY * k * k;
                if (this.elapsedMs >= T.LEAVE_MS) {
                    const rest = this.scared ? T.SCARED_MS : T.REST_MS;
                    this.enter('resting');
                    this.restMs = rest;
                    return 'resting';
                }
                return null;
            }
            case 'resting':
                if (this.elapsedMs < this.restMs) return null;
                this.scared = false;
                return input.active ? this.enter('circling', input.view) : this.enter('away');
        }
    }

    /** Did the swoop pass through the box since the last step (sampled along the way)? */
    sweptHits (box: Box): boolean
    {
        const T = this.t, dx = this.x - this.prev.x, dy = this.y - this.prev.y;
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / T.SWEEP_STEP_PX));
        for (let i = 1; i <= n; i++) {
            if (strikes({ x: this.prev.x + dx * i / n, y: this.prev.y + dy * i / n }, T.HIT, box)) return true;
        }
        return false;
    }

    /** The side it attacks from: behind the cat (`facing`) if that line is free, else the other; null = neither. */
    private side (input: StrikeInput): 1 | -1 | null
    {
        for (const dir of [input.facing, (input.facing > 0 ? -1 : 1) as 1 | -1]) {
            if (!input.clear || input.clear(swoopAt(input.aim, dir, 0, this.t.SWOOP), input.aim)) return dir;
        }
        return null;
    }

    private circle (deltaMs: number, view: Box): void
    {
        const C = this.t.CIRCLE;
        this.circleMs += deltaMs;
        const a = (this.circleMs / C.PERIOD_MS) * Math.PI * 2;
        this.x = view.x + view.width / 2 + C.RADIUS_X * Math.cos(a);
        this.y = view.y + C.TOP_PX + C.RADIUS_Y * Math.sin(a);
    }

    private enter (phase: OwlStrikePhase, view?: Box): OwlStrikePhase
    {
        this.phase = phase;
        this.elapsedMs = 0;
        if (phase === 'leaving') this.from = { x: this.x, y: this.y };
        if (phase === 'circling' && view) this.circle(0, view);
        if (phase === 'away' || phase === 'resting') this.circleMs = 0;
        return phase;
    }
}
