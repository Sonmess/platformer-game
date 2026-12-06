/**
 * A swarm of moths in the deep woods (M14 step 8, ADR 0020): they flutter about their spot until the firefly comes near,
 * then fly to it and circle it, and its light dims while they crowd it. The firefly's flash (the cat's meow) scatters
 * them into the dark and the light comes back; scattered moths stay away until the cat dies (like the toad). They lose
 * interest when the firefly gets too far from their spot. Pure, so it is unit-tested in Node; src/entities/Moths.ts draws
 * them.
 *
 * idle → swarming (following the firefly; back home when it is out of their leash or dark) → scattering → gone.
 */

import type { Point } from './firefly';

export type SwarmPhase = 'idle' | 'swarming' | 'scattering' | 'gone';

export interface SwarmTuning
{
    COUNT: number;
    NOTICE_PX: number;          // the (lit) firefly this near their spot: they come
    LEASH_PX: number;           // the firefly this far from their spot: they give up and go home
    SPEED_PX_S: number;         // how fast the swarm moves (faster than the cat runs, so they keep up)
    CLOSE_PX: number;           // the swarm this near the firefly: it is crowded, the light dims
    DIM: { SHARE: number; MS: number };     // the light loses SHARE at full dim; dims / comes back over MS
    ORBIT: { PX: number; IDLE_PX: number; TURN_MS: number; SQUASH: number; FLUTTER_MS: number };
    SCATTER: { REACH_PX: number; PX_S: number; MS: number };
}

/** One moth as drawn: where it is and how visible (fading while it scatters). */
export interface Moth { x: number; y: number; alpha: number }

export class MothSwarm
{
    phase: SwarmPhase = 'idle';
    center: Point;
    /** How crowded the firefly is (0 … 1): its light loses DIM.SHARE of itself at 1. */
    dim = 0;
    private ms = 0;
    private scatterMs = 0;

    constructor (readonly home: Point, private readonly t: SwarmTuning)
    {
        this.center = { ...home };
    }

    /** What is left of the firefly's light under this swarm (1 = all of it). */
    get lightFactor (): number
    {
        return 1 - this.t.DIM.SHARE * this.dim;
    }

    /** Back on their spot, fluttering (the cat came back after a death). */
    reset (): void
    {
        this.phase = 'idle';
        this.center = { ...this.home };
        this.dim = 0;
        this.scatterMs = 0;
    }

    /** The firefly flashed at `at`: a swarm around it within SCATTER.REACH_PX scatters. True if it did. */
    flash (at: Point): boolean
    {
        if (this.phase !== 'swarming' || Math.hypot(at.x - this.center.x, at.y - this.center.y) > this.t.SCATTER.REACH_PX) return false;
        this.phase = 'scattering';
        this.scatterMs = 0;
        return true;
    }

    /**
     * Advances it. `firefly` = where the firefly is, or null when it does not draw them (dark, or none in the level).
     * Returns 'swarm' when they set off toward it, 'home' when they give up on it, else null.
     */
    update (deltaMs: number, firefly: Point | null): 'swarm' | 'home' | null
    {
        const T = this.t;
        this.ms += deltaMs;
        let event: 'swarm' | 'home' | null = null;
        const near = (p: Point, q: Point, d: number) => Math.hypot(p.x - q.x, p.y - q.y) <= d;
        if (this.phase === 'idle' && firefly && near(firefly, this.home, T.NOTICE_PX)) {
            this.phase = 'swarming';
            event = 'swarm';
        }
        let crowded = false;
        if (this.phase === 'swarming') {
            const chase = firefly && near(firefly, this.home, T.LEASH_PX) ? firefly : null;
            const target = chase ?? this.home;
            const dx = target.x - this.center.x, dy = target.y - this.center.y, d = Math.hypot(dx, dy);
            const step = T.SPEED_PX_S * deltaMs / 1000;
            this.center = d <= step ? { ...target } : { x: this.center.x + dx / d * step, y: this.center.y + dy / d * step };
            crowded = chase !== null && near(chase, this.center, T.CLOSE_PX);
            if (!chase && near(this.center, this.home, 0.5)) {
                this.phase = 'idle';
                this.center = { ...this.home };
                event = 'home';
            }
        } else if (this.phase === 'scattering') {
            this.scatterMs += deltaMs;
            if (this.scatterMs >= T.SCATTER.MS) this.phase = 'gone';
        }
        const ease = deltaMs / T.DIM.MS;
        this.dim = crowded ? Math.min(1, this.dim + ease) : Math.max(0, this.dim - ease);
        return event;
    }

    /** Where each moth is now: around the swarm's centre (a wide flutter about the firefly, a small one at home). */
    moths (): Moth[]
    {
        if (this.phase === 'gone') return [];
        const T = this.t, O = T.ORBIT, out: Moth[] = [];
        const r0 = this.phase === 'idle' ? O.IDLE_PX : O.PX;
        const spread = this.phase === 'scattering' ? T.SCATTER.PX_S * this.scatterMs / 1000 : 0;
        const alpha = this.phase === 'scattering' ? Math.max(0, 1 - this.scatterMs / T.SCATTER.MS) : 1;
        for (let i = 0; i < T.COUNT; i++) {
            const dir = i % 2 === 0 ? 1 : -1;
            const a = 2 * Math.PI * (i / T.COUNT + dir * this.ms / (O.TURN_MS * (1 + i * 0.13)));
            const r = r0 * (0.6 + 0.4 * Math.sin(this.ms / O.FLUTTER_MS + i * 1.7)) + spread;     // in and out, each its own way
            out.push({ x: this.center.x + Math.cos(a) * r, y: this.center.y + Math.sin(a) * r * O.SQUASH, alpha });
        }
        return out;
    }
}
