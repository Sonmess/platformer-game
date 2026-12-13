import Phaser from 'phaser';
import { DEPTH, JUICE, SLED_FX } from '../config/constants';
import { EV, events } from '../core/events';
import { Trail } from '../core/trail';
import type { Player } from '../entities/Player';

/** What SledFx asks the level: the ground's top under x (null = none), and whether there is snow at (x, y). */
export interface SledGround
{
    surfaceAt (x: number, fromY: number): number | null;
    snowAt (x: number, y: number): boolean;
}

/**
 * The sled ride's snow (M16 step 8; tuning SLED_FX): a spray off the front while braking, a burst on landing, a puff where
 * snow hits or the sled bumps or crashes, the track behind the runners, glints on the snow in view. Like Effects it only
 * listens to events and reads the player; the ride plays the same without it. Game makes one for a sled level and calls
 * `update()` every frame.
 */
export class SledFx
{
    readonly trail = new Trail(SLED_FX.TRAIL.SPACING_PX, SLED_FX.TRAIL.MAX_POINTS, SLED_FX.TRAIL.MAX_STEP_PX);
    private readonly snow: Phaser.GameObjects.Particles.ParticleEmitter;
    private readonly dirt: Phaser.GameObjects.Particles.ParticleEmitter;
    private readonly glints: Phaser.GameObjects.Particles.ParticleEmitter;
    private readonly leaves: Phaser.GameObjects.Particles.ParticleEmitter;
    private readonly track: Phaser.GameObjects.Graphics;
    private sprayMs = 0;
    private glintMs = 0;
    private readonly handlers: [string, (...args: never[]) => void][];

    constructor (private readonly scene: Phaser.Scene, private readonly player: Player, private readonly ground: SledGround)
    {
        const S = SLED_FX.SPRAY;
        const spray = (tint: readonly number[]) => scene.add.particles(0, 0, JUICE.SPARK.key, {
            speed: S.SPEED, angle: S.ANGLE, gravityY: S.GRAVITY_Y, lifespan: S.LIFESPAN, scale: { start: 2, end: 1 },
            alpha: { start: 1, end: 0 }, tint: [...tint], emitting: false
        }).setDepth(DEPTH.EFFECTS);
        this.snow = spray(SLED_FX.SNOW_TINT);
        this.dirt = spray(SLED_FX.DIRT_TINT);
        this.glints = scene.add.particles(0, 0, JUICE.SPARK.key, {
            speed: 0, lifespan: SLED_FX.GLINT.LIFESPAN, scale: 1, alpha: { start: 1, end: 0 }, tint: [0xffffff], emitting: false
        }).setDepth(DEPTH.PLATFORMS);
        this.leaves = spray(SLED_FX.LEAVES.TINT);       // the stop in the leaf pile (step 10)
        this.track = scene.add.graphics().setDepth(SLED_FX.TRAIL.DEPTH);
        this.handlers = [
            [EV.SLED_LAND, ({ x, y, impact }: { x: number; y: number; impact: number }) => {
                const L = SLED_FX.LAND;
                const n = Math.round(L.MIN + (L.MAX - L.MIN) * Math.min(1, impact / L.FULL_IMPACT));
                this.burst(x, y, n);
            }],
            [EV.SLED_TAKEOFF, () => this.trail.lift()],
            [EV.SLED_BOARD, () => this.trail.lift()],
            [EV.SLED_STUMBLE, ({ x, y }: { x: number; y: number }) => this.burst(x, y, SLED_FX.PUFF)],
            [EV.SLED_CRASH, ({ x, y }: { x: number; y: number }) => this.burst(x, y, SLED_FX.PUFF)],
            [EV.SLED_STOP, ({ x, y }: { x: number; y: number }) => this.leaves.explode(SLED_FX.LEAVES.COUNT, x, y)],
            [EV.SNOWCAP_LAND, ({ x, y }: { x: number; y: number }) => this.burst(x, y, SLED_FX.PUFF)]
        ];
        for (const [name, fn] of this.handlers) events.on(name, fn, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            for (const [name, fn] of this.handlers) events.off(name, fn, this);
        });
    }

    /** Live particles (the test API adds them to the level's). */
    get particles (): number
    {
        return [this.snow, this.dirt, this.glints, this.leaves].reduce((n, e) => n + e.getAliveParticleCount(), 0);
    }

    update (deltaMs: number): void
    {
        const sled = this.player.sled;
        if (sled && sled.onGround && !this.player.dying) {
            if (this.ground.snowAt(sled.x, sled.y)) this.trail.add(sled.x, sled.y);
            else this.trail.lift();
            this.sprayMs -= deltaMs;
            if (this.player.braking && sled.speed > SLED_FX.SPRAY.MIN_SPEED && this.sprayMs <= 0) {
                this.sprayMs = SLED_FX.SPRAY.EVERY_MS;
                const x = sled.x + SLED_FX.SPRAY.AHEAD_PX;
                (this.snowUnder(x, sled.y) ? this.snow : this.dirt).explode(SLED_FX.SPRAY.COUNT, x, sled.y);
            }
        }
        this.glintMs -= deltaMs;
        if (this.glintMs <= 0) {
            this.glintMs = SLED_FX.GLINT.EVERY_MS;
            const view = this.scene.cameras.main.worldView;
            const x = Math.round(view.x + Math.random() * view.width);
            const y = this.ground.surfaceAt(x, view.y);
            if (y !== null && y < view.bottom && this.ground.snowAt(x, y)) this.glints.emitParticleAt(x, Math.round(y) + 1, 1);
        }
        this.drawTrail();
    }

    private burst (x: number, y: number, n: number): void
    {
        (this.snowUnder(x, y) ? this.snow : this.dirt).explode(n, x, y);
    }

    /** Snow on the ground under (x, y): ahead on a slope down the ground is lower than the sled, so look for its top. */
    private snowUnder (x: number, y: number): boolean
    {
        const top = this.ground.surfaceAt(x, y - SLED_FX.LOOK_UP_PX);
        return top !== null && this.ground.snowAt(x, top);
    }

    /** The track: a line along the points, the oldest faintest; none across a gap. */
    private drawTrail (): void
    {
        const g = this.track.clear(), pts = this.trail.points, T = SLED_FX.TRAIL;
        for (let i = 1; i < pts.length; i++) {
            if (pts[i].gap) continue;
            g.lineStyle(1, T.COLOR, T.ALPHA * i / pts.length);
            g.lineBetween(pts[i - 1].x, Math.round(pts[i - 1].y) + 0.5, pts[i].x, Math.round(pts[i].y) + 0.5);
        }
    }
}
