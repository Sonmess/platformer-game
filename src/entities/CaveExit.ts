import Phaser from 'phaser';
import { DEPTH, EXIT, JUICE } from '../config/constants';

/**
 * Art around a level's goal (`LevelDef.exit`, art from tools/exit.mjs), with fireflies drifting in front of it unless
 * it is `front` or dark (`fireflies: false`, level 2's mouth deeper into the cave). Pure decoration around the level's
 * goal zone: its bottom-right corner sits on the goal's bottom-right corner (or the map's, `at: 'mapEnd'`).
 */
export class CaveExit
{
    readonly image: Phaser.GameObjects.Image;
    readonly fireflies: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

    /** `front`: drawn in front of the cat (the rock the cat runs into at the end of level 1), with no fireflies. */
    constructor (scene: Phaser.Scene, textureKey: string, right: number, bottom: number, front = false, fireflies = !front)
    {
        this.image = scene.add.image(right, bottom, textureKey).setOrigin(1, 1).setDepth(front ? DEPTH.FOREGROUND : DEPTH.CLIMBABLES);
        if (!fireflies) return;
        const { AREA } = EXIT;
        this.fireflies = scene.add.particles(0, 0, JUICE.SPARK.key, {
            // In front of the opening, in the moonlight.
            emitZone: { type: 'random', source: { getRandomPoint: p => {
                p.x = Phaser.Math.Between(right - AREA.LEFT, right - AREA.RIGHT);
                p.y = Phaser.Math.Between(bottom - AREA.TOP, bottom - AREA.BOTTOM);
            } } },
            frequency: EXIT.FIREFLY_EVERY_MS,
            lifespan: EXIT.LIFESPAN,
            speedX: EXIT.SPEED_X,
            speedY: EXIT.SPEED_Y,
            scale: 1,
            alpha: { start: 1, end: 0, ease: 'Sine.easeIn' },
            tint: [...EXIT.TINT]
        }).setDepth(DEPTH.EFFECTS);
    }
}
