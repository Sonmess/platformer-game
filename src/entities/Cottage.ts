import Phaser from 'phaser';
import { DEPTH, HOME, JUICE } from '../config/constants';
import { bakeEffectTextures } from '../systems/Effects';

/**
 * The cottage at the end of the journey (art from tools/dawn.mjs): its door's centre at `doorX`, its bottom at `bottom`,
 * smoke rising from the chimney, optionally a fence on both sides. Pure decoration; the Game opens and shuts the door
 * during the homecoming, the Ending scene shows it again at sunrise.
 */
export class Cottage
{
    readonly image: Phaser.GameObjects.Sprite;
    readonly smoke: Phaser.GameObjects.Particles.ParticleEmitter;
    readonly fence: Phaser.GameObjects.Image[] = [];

    constructor (scene: Phaser.Scene, readonly doorX: number, readonly bottom: number, withFence = true)
    {
        const C = HOME.COTTAGE, S = HOME.SMOKE, F = HOME.FENCE;
        const left = doorX - C.DOOR_X, top = bottom - C.frameHeight;
        this.image = scene.add.sprite(left, top, C.key, C.SHUT).setOrigin(0).setDepth(DEPTH.CLIMBABLES);
        if (withFence) {
            for (let i = 0; i < F.LEFT; i++) this.fence.push(scene.add.image(left + F.OVERLAP_PX - (i + 1) * F.WIDTH, bottom, F.key));
            for (let i = 0; i < F.RIGHT; i++) this.fence.push(scene.add.image(left + C.frameWidth - F.OVERLAP_PX + i * F.WIDTH, bottom, F.key));
            this.fence.forEach(f => f.setOrigin(0, 1).setDepth(DEPTH.CLIMBABLES - 1));
        }
        bakeEffectTextures(scene);
        this.smoke = scene.add.particles(left + S.X, top + S.Y, JUICE.SPARK.key, {
            frequency: S.EVERY_MS,
            lifespan: S.LIFESPAN,
            speedX: { ...S.SPEED_X },
            speedY: { ...S.SPEED_Y },
            scale: { ...S.SCALE },
            alpha: { ...S.ALPHA },
            tint: [...S.TINT]
        }).setDepth(DEPTH.CLIMBABLES - 1);
    }

    get open (): boolean
    {
        return Number(this.image.frame.name) === HOME.COTTAGE.OPEN;
    }

    setOpen (open: boolean): void
    {
        this.image.setFrame(open ? HOME.COTTAGE.OPEN : HOME.COTTAGE.SHUT);
    }
}
