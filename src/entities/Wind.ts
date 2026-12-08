import Phaser from 'phaser';
import { WIND } from '../config/constants';
import { EV, events } from '../core/events';
import { Gust } from '../core/wind';

export interface WindZoneDef
{
    x: number;
    y: number;
    width: number;
    height: number;
    /** +1 blows to the right, -1 to the left. */
    dir: 1 | -1;
    /** px/s on the ground at full strength. */
    power: number;
    /** How far into its cycle it starts (ms). */
    offsetMs?: number;
}

/** Bakes the wind's particle textures (once; textures outlive scene restarts). */
function bakeTextures (scene: Phaser.Scene): void
{
    const { STREAK, LEAF } = WIND.LOOK;
    for (const t of [{ key: STREAK.KEY, w: STREAK.WIDTH, h: STREAK.HEIGHT, color: STREAK.COLOR }, { key: LEAF.KEY, w: LEAF.WIDTH, h: LEAF.HEIGHT, color: 0xffffff }]) {
        if (scene.textures.exists(t.key)) continue;
        const g = scene.add.graphics();
        g.fillStyle(t.color).fillRect(0, 0, t.w, t.h);
        g.generateTexture(t.key, t.w, t.h);
        g.destroy();
    }
}

/**
 * A stretch where gusts blow (M15 step 7; Tiled rectangle `wind`): its `Gust` (src/core/wind.ts) and what shows it — lines
 * streaking through the air and grass bits and leaves blown off the ground, sparse while it warns (more toward the gust),
 * thick in it, a few as it fades — only in the part of the zone in view. Emits `wind:warn` / `wind:gust` at the point of
 * the zone nearest the view's centre (Audio plays them only near the view). Game reads `push()` for the cat.
 */
export class WindZone
{
    readonly gust: Gust;
    readonly rect: Phaser.Geom.Rectangle;
    readonly dir: 1 | -1;
    readonly power: number;
    readonly streaks: Phaser.GameObjects.Particles.ParticleEmitter;
    readonly leaves: Phaser.GameObjects.Particles.ParticleEmitter;
    private streakDue = 0;
    private leafDue = 0;

    constructor (scene: Phaser.Scene, def: WindZoneDef)
    {
        bakeTextures(scene);
        this.rect = new Phaser.Geom.Rectangle(def.x, def.y, def.width, def.height);
        this.dir = def.dir;
        this.power = def.power;
        this.gust = new Gust(WIND, def.offsetMs ?? 0);
        const { STREAK, LEAF, DEPTH } = WIND.LOOK;
        const along = (r: { min: number; max: number }) => (def.dir > 0 ? { min: r.min, max: r.max } : { min: -r.max, max: -r.min });
        this.streaks = scene.add.particles(0, 0, STREAK.KEY, {
            emitting: false,
            speedX: along(STREAK.SPEED),
            speedY: 0,
            lifespan: STREAK.LIFESPAN,
            alpha: { values: [...STREAK.ALPHA], interpolation: 'linear' }
        }).setDepth(DEPTH);
        this.leaves = scene.add.particles(0, 0, LEAF.KEY, {
            emitting: false,
            speedX: along(LEAF.SPEED),
            speedY: LEAF.SPEED_Y,
            gravityY: LEAF.GRAVITY_Y,
            lifespan: LEAF.LIFESPAN,
            rotate: { min: 0, max: 360 },
            tint: [...LEAF.TINT],
            alpha: { start: 1, end: 0 }
        }).setDepth(DEPTH);
    }

    /** Is the point (the cat's centre) in this stretch? */
    contains (x: number, y: number): boolean
    {
        return this.rect.contains(x, y);
    }

    update (deltaMs: number, view: Phaser.Geom.Rectangle): void
    {
        const at = this.nearest(view.centerX, view.centerY);
        for (const phase of this.gust.update(deltaMs)) {
            if (phase === 'warning') events.emit(EV.WIND_WARN, { ...at, dir: this.dir });
            else if (phase === 'gust') events.emit(EV.WIND_GUST, { ...at, dir: this.dir });
        }
        this.stir(deltaMs, view);
    }

    /** Particles in the part of the zone in view (and a margin upwind, so they blow in), as many as the phase asks for. */
    private stir (deltaMs: number, view: Phaser.Geom.Rectangle): void
    {
        const { STREAK, LEAF, MARGIN_PX } = WIND.LOOK;
        const g = this.gust;
        const rate = (r: { WARN: readonly [number, number]; GUST: number; FADE: number }) =>
            g.phase === 'warning' ? r.WARN[0] + (r.WARN[1] - r.WARN[0]) * g.warning
            : g.phase === 'gust' ? r.GUST * Math.max(0.5, g.strength)
            : g.phase === 'fading' ? r.FADE : 0;
        const area = Phaser.Geom.Rectangle.Intersection(this.rect,
            new Phaser.Geom.Rectangle(view.x - MARGIN_PX, view.y - MARGIN_PX, view.width + 2 * MARGIN_PX, view.height + 2 * MARGIN_PX));
        if (area.width <= 0 || area.height <= 0) { this.streakDue = this.leafDue = 0; return; }
        this.streakDue += rate(STREAK.PER_S) * deltaMs / 1000;
        this.leafDue += rate(LEAF.PER_S) * deltaMs / 1000;
        for (; this.streakDue >= 1; this.streakDue--) {
            this.streaks.emitParticle(1, area.x + Math.random() * area.width, area.y + Math.random() * area.height);
        }
        const low = area.height * LEAF.LOW;
        for (; this.leafDue >= 1; this.leafDue--) {
            this.leaves.emitParticle(1, area.x + Math.random() * area.width, area.bottom - Math.random() * low);
        }
    }

    /** The point of the zone nearest (x, y). */
    nearest (x: number, y: number): { x: number; y: number }
    {
        const r = this.rect;
        return { x: Phaser.Math.Clamp(x, r.left, r.right), y: Phaser.Math.Clamp(y, r.top, r.bottom) };
    }

    destroy (): void
    {
        this.streaks.destroy();
        this.leaves.destroy();
    }
}
