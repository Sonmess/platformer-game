import Phaser from 'phaser';
import { DEPTH, HILL, JUICE, type ParallaxLayerDef } from '../config/constants';
import { EV, events } from '../core/events';
import { bakeEffectTextures } from '../systems/Effects';

/**
 * Smoke from a chimney in the valley beyond the hill (M15 step 9): a Tiled point `smoke` = where the plume starts as seen
 * with the camera at the level's right end (below the ridge's top, so the rock hides it). It drifts by with the layer
 * HILL.SMOKE.LAYER (its scroll factor; the point is moved so it shows where Tiled put it at that end) and sits just in
 * front of that layer, behind the nearer ones and the terrain. It rises on the scene's `smoke` cue (also when skipped).
 */
export class ChimneySmoke
{
    readonly emitter: Phaser.GameObjects.Particles.ParticleEmitter;
    on = false;

    constructor (scene: Phaser.Scene, at: { x: number; y: number }, layers: readonly ParallaxLayerDef[], endScrollX: number)
    {
        const S = HILL.SMOKE;
        const i = Math.max(0, layers.findIndex(l => l.key === S.LAYER));
        const factor = layers[i]?.factor ?? 1;
        bakeEffectTextures(scene);
        // On screen: x - scrollX × factor; at the end (scrollX = endScrollX) that is where Tiled's point shows with factor 1.
        this.emitter = scene.add.particles(at.x - endScrollX * (1 - factor), at.y, JUICE.SPARK.key, {
            frequency: S.EVERY_MS,
            lifespan: S.LIFESPAN,
            speedX: { ...S.SPEED_X },
            speedY: { ...S.SPEED_Y },
            scale: { ...S.SCALE },
            alpha: { ...S.ALPHA },
            tint: [...S.TINT],
            emitting: false
        }).setScrollFactor(factor, 1).setDepth(DEPTH.PARALLAX + i * 2 + 1);

        const onCue = ({ cue }: { cue: string }) => {
            if (cue !== S.CUE || this.on) return;
            this.on = true;
            this.emitter.start();
        };
        events.on(EV.CUTSCENE_CUE, onCue);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(EV.CUTSCENE_CUE, onCue));
    }
}
