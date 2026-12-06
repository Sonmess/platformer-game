import Phaser from 'phaser';
import { ANIM, ASSETS, CHECKPOINT, GLOW, TILE } from '../config/constants';
import { Glow, glowPulse } from '../core/glow';
import type { Light } from '../core/light';
import { addCluster } from './GlowMushrooms';

/**
 * A campfire at the bottom centre of a Tiled rectangle; it burns while it is the current checkpoint. The trigger zone is
 * the rectangle widened a little and stretched up (CHECKPOINT), so a jump over the fire still counts.
 *
 * In the deep woods (`look` 'mushrooms', M14 step 5) it is a cluster of big glowing mushrooms instead: dark until the cat
 * reaches it, then it kindles and stays lit (a light in the dark), brightest while it is the current one.
 */
export class Checkpoint extends Phaser.GameObjects.Zone
{
    declare body: Phaser.Physics.Arcade.StaticBody;
    /** Respawn point at the player's feet. */
    readonly respawn: { x: number; y: number };
    private readonly fire: Phaser.GameObjects.Sprite | null = null;
    private readonly glow: Glow | null = null;
    private readonly litCaps: Phaser.GameObjects.Image | null = null;
    private isCurrent = false;
    private radiusNow = 0;
    private ms = 0;

    constructor (scene: Phaser.Scene, x: number, y: number, w: number, h: number, readonly look: 'campfire' | 'mushrooms' = 'campfire')
    {
        const bottom = y + h;
        const top = Math.max(0, bottom - CHECKPOINT.TRIGGER_TILES * TILE);
        super(scene, x - CHECKPOINT.PAD_X, top, w + 2 * CHECKPOINT.PAD_X, bottom - top);
        this.setOrigin(0);
        scene.add.existing(this);
        scene.physics.add.existing(this, true);

        const cx = x + w / 2;
        this.respawn = { x: cx, y: y + h };
        if (look === 'campfire') {
            this.fire = scene.add.sprite(cx, y + h, ASSETS.CAMPFIRE.unlit.key).setOrigin(0.5, 1);
        } else {
            this.glow = new Glow(GLOW.KINDLE_MS);
            this.litCaps = addCluster(scene, cx, y + h, GLOW.LOOK.BIG);
        }
    }

    /** The checkpoint the player will respawn at (only one at a time). */
    get current (): boolean
    {
        return this.isCurrent;
    }

    /** Exposed to the test API: the campfire burns / the mushrooms are the current, lit checkpoint. */
    get lit (): boolean
    {
        return this.fire ? this.fire.anims.isPlaying : this.isCurrent && this.glow!.phase !== 'dark';
    }

    /** The mushrooms have been reached (they glow from then on); false for a campfire. */
    get glowing (): boolean
    {
        return this.glow !== null && this.glow.phase !== 'dark';
    }

    setCurrent (current: boolean): this
    {
        this.isCurrent = current;
        if (this.fire) {
            if (current) this.fire.play(ANIM.CAMPFIRE);
            else this.fire.stop().setTexture(ASSETS.CAMPFIRE.unlit.key);
        } else if (current) {
            this.glow!.kindle();
        }
        return this;
    }

    /** Kindles the mushrooms and eases their light between the current and the reached size (nothing for a campfire). */
    update (deltaMs: number): void
    {
        if (!this.glow) return;
        this.ms += deltaMs;
        this.glow.update(deltaMs);
        this.litCaps!.setAlpha(this.glow.strength);
        const C = GLOW.CHECKPOINT, target = (this.isCurrent ? C.RADIUS_PX : C.REACHED_PX) * this.glow.strength;
        this.radiusNow += (target - this.radiusNow) * (1 - Math.exp(-deltaMs / C.EASE_MS));
    }

    /** The mushrooms' light, or null (dark, or a campfire). */
    get light (): Light | null
    {
        if (!this.glow || this.radiusNow < 1) return null;
        const L = GLOW.LIGHT;
        return { x: this.respawn.x, y: this.respawn.y + GLOW.CHECKPOINT.OFFSET_Y, radius: this.radiusNow * glowPulse(this.ms, this.respawn.x, L.PULSE, L.PULSE_PERIOD_MS) };
    }
}
