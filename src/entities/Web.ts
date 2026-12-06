import Phaser from 'phaser';
import { DEPTH, WEB } from '../config/constants';
import { EV, events } from '../core/events';
import type { Box } from '../core/claw';
import type { Point } from '../core/firefly';

/**
 * The spider web at the night's start (M14 step 10; Tiled rectangle `web`, its bottom on the ground): whole, with the
 * firefly caught in it, it blocks the way (up to the top of the level, so no jump gets over it) until one claw swipe tears
 * it; torn, it is only a few strands hanging. Art from tools/night.mjs.
 */
export class Web
{
    readonly zone: Phaser.GameObjects.Zone;
    readonly image: Phaser.GameObjects.Image;
    /** Where the firefly hangs in it. */
    readonly catchAt: Point;
    torn: boolean;

    constructor (private readonly scene: Phaser.Scene, private readonly rect: { x: number; y: number; width: number; height: number }, whole: boolean)
    {
        const bottom = rect.y + rect.height;
        this.zone = scene.add.zone(rect.x, 0, rect.width, bottom).setOrigin(0);
        scene.physics.add.existing(this.zone, true);
        this.torn = !whole;
        (this.zone.body as Phaser.Physics.Arcade.StaticBody).enable = whole;
        this.image = scene.add.image(rect.x + rect.width / 2, bottom, WEB.ART.key, whole ? WEB.ART.WHOLE : WEB.ART.TORN)
            .setOrigin(0.5, 1).setDepth(DEPTH.CLIMBABLES);
        this.catchAt = { x: rect.x + rect.width / 2, y: rect.y + rect.height * WEB.CATCH_Y };
    }

    /** What a claw swipe must reach: the web as drawn. */
    get box (): Box
    {
        const r = this.rect;
        return { left: r.x, right: r.x + r.width, top: r.y, bottom: r.y + r.height };
    }

    /** One swipe tears it (the way is open): bits of silk drift down, the strands sway. False if it was torn already. */
    tear (): boolean
    {
        if (this.torn) return false;
        this.torn = true;
        (this.zone.body as Phaser.Physics.Arcade.StaticBody).enable = false;
        this.image.setFrame(WEB.ART.TORN);
        const x = this.image.x, S = WEB.SILK;
        this.scene.tweens.add({ targets: this.image, x: x + WEB.SHAKE.PX, duration: WEB.SHAKE.MS / 2, yoyo: true });
        for (let i = 0; i < S.COUNT; i++) {
            const bit = this.scene.add.rectangle(x + (i / (S.COUNT - 1) - 0.5) * this.rect.width, this.catchAt.y + (i % 3) * 4, 1, 2, S.COLOR)
                .setDepth(DEPTH.EFFECTS);
            this.scene.tweens.add({
                targets: bit, x: bit.x + (i % 2 ? 1 : -1) * S.SPREAD_PX * (0.4 + (i % 4) * 0.2), y: bit.y + S.FALL_PX,
                alpha: 0, duration: S.MS, ease: 'Sine.easeOut', onComplete: () => bit.destroy()
            });
        }
        events.emit(EV.WEB_TEAR, { x, y: this.catchAt.y });
        return true;
    }
}
