import Phaser from 'phaser';
import { DEPTH, HOLLOW } from '../config/constants';
import { EV, events } from '../core/events';
import { Hollow } from '../core/hollow';
import type { Point } from '../core/firefly';

/** A treasure it may hide: shown or not, and its body on or off. */
interface Hideable extends Phaser.GameObjects.Sprite
{
    body: Phaser.Physics.Arcade.StaticBody;
}

/**
 * The hollow tree of the deep woods (M14 step 11; Tiled point `hollow` = its foot): a big old trunk behind the terrain
 * whose hollow hides the golden fish until the firefly flashes near it (`flash()`); then the hollow glints and the fish
 * can be taken. Art from tools/night.mjs.
 */
export class HollowTree
{
    readonly logic: Hollow;
    readonly image: Phaser.GameObjects.Image;
    private readonly hidden: Hideable[] = [];

    constructor (private readonly scene: Phaser.Scene, readonly x: number, readonly y: number)
    {
        this.logic = new Hollow({ x, y: y - HOLLOW.OPENING_Y }, HOLLOW.REVEAL_PX);
        // Behind the fish (DEPTH.TREASURE), both behind the terrain.
        this.image = scene.add.image(x, y, HOLLOW.ART.key, HOLLOW.ART.DARK).setOrigin(0.5, 1).setDepth(DEPTH.TREASURE - 1);
    }

    get opening (): Point
    {
        return this.logic.opening;
    }

    /** A treasure inside: hidden (and out of reach) until the hollow shows. True if it took it. */
    hide (treasure: Hideable): boolean
    {
        if (!this.logic.holds(treasure, HOLLOW.HOLD_PX)) return false;
        this.hidden.push(treasure);
        treasure.setVisible(false);
        treasure.body.enable = false;
        return true;
    }

    /** The firefly flashed at `at`: the hollow shows if near enough (fish out, a sparkle). */
    flash (at: Point): boolean
    {
        if (!this.logic.flash(at)) return false;
        this.image.setFrame(HOLLOW.ART.SHOWN);
        for (const t of this.hidden) {
            if (!t.active) continue;
            t.setVisible(true);
            t.body.enable = true;
        }
        const S = HOLLOW.SPARKLE, o = this.opening;
        for (let i = 0; i < S.COUNT; i++) {
            const a = (i / S.COUNT) * Math.PI * 2;
            const bit = this.scene.add.rectangle(o.x, o.y, 1, 1, S.COLOR).setDepth(DEPTH.NIGHT_GLOW);
            this.scene.tweens.add({ targets: bit, x: o.x + Math.cos(a) * S.PX, y: o.y + Math.sin(a) * S.PX, alpha: 0,
                duration: S.MS, ease: 'Sine.easeOut', onComplete: () => bit.destroy() });
        }
        events.emit(EV.HOLLOW_REVEAL, { ...o });
        return true;
    }
}
