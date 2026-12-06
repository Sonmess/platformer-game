import Phaser from 'phaser';
import { DEPTH, SPIDER } from '../config/constants';
import { EV, events } from '../core/events';
import { SpiderDrop, type SpiderPhase } from '../core/spider';
import { Enemy } from './Enemy';

/**
 * The spider on its thread (M14 step 7; Tiled point `spider` = where the thread hangs from): `SpiderDrop`
 * (src/core/spider.ts) drops it on a cat below and climbs it back. No gravity: positioned directly like the bat. Touching
 * it hurts; a meow sends it back up its thread, the claw drives it off for good. Art from tools/night.mjs.
 */
export class Spider extends Enemy
{
    readonly spiky = false;
    readonly drop: SpiderDrop;
    private readonly anchor: { x: number; y: number };
    private readonly thread: Phaser.GameObjects.Graphics;
    private twitchMs = 0;
    private twitchSide: 1 | -1 = 1;

    /** `bottom` = the lowest offset of its hitbox centre below the anchor (Game finds the ground under it). */
    constructor (scene: Phaser.Scene, x: number, y: number, bottom: number)
    {
        super(scene, 'spider', x, y + SPIDER.HANG_PX, SPIDER.WIDTH, SPIDER.HEIGHT, SPIDER.LOOK.KEYS.hang);
        this.anchor = { x, y };
        this.drop = new SpiderDrop(SPIDER, bottom);
        this.body.setAllowGravity(false);
        this.body.moves = false;
        this.thread = scene.add.graphics().setDepth(DEPTH.PLAYER - 2);
        this.once(Phaser.GameObjects.Events.DESTROY, () => this.thread.destroy());
    }

    get phase (): SpiderPhase
    {
        return this.drop.phase;
    }

    /** Back where it hangs (the cat came back after a death); a spider driven off stays gone. */
    reset (): void
    {
        if (this.gone) return;
        this.drop.reset();
        this.calm();
        this.setPosition(this.anchor.x, this.anchor.y + this.drop.offset);
    }

    protected move (deltaMs: number, player: Phaser.Geom.Rectangle): void
    {
        const entered = this.drop.update(deltaMs, { x: player.centerX - this.x, y: player.centerY - this.y });
        if (entered === 'twitching') events.emit(EV.SPIDER_TWITCH, { x: this.x, y: this.y });
        else if (entered === 'dropping') events.emit(EV.SPIDER_DROP, { x: this.x, y: this.y });
        let dx = 0;
        if (this.drop.phase === 'twitching') {          // the warning: a little jiggle sideways
            this.twitchMs -= deltaMs;
            if (this.twitchMs <= 0) { this.twitchMs = SPIDER.TWITCH_MS; this.twitchSide = this.twitchSide > 0 ? -1 : 1; }
            dx = this.twitchSide * SPIDER.TWITCH_PX;
        }
        this.setPosition(this.anchor.x + dx, this.anchor.y + this.drop.offset);
    }

    /** Scared: no drop; it climbs back up its thread. */
    protected override whileScared (deltaMs: number): void
    {
        this.drop.climbBack();
        this.drop.update(deltaMs, null);
        this.setPosition(this.anchor.x, this.anchor.y + this.drop.offset);
    }

    protected show (sprite: Phaser.GameObjects.Sprite): void
    {
        sprite.stop().setTexture(this.scared ? SPIDER.LOOK.KEYS.scared : SPIDER.LOOK.KEYS.hang).setFlipX(false);
        this.drawThread(sprite.x, this.body.bottom - sprite.height);
    }

    protected showFleeing (sprite: Phaser.GameObjects.Sprite): void
    {
        sprite.stop().setTexture(SPIDER.LOOK.KEYS.scared);
        this.thread.clear();
    }

    private drawThread (x: number, top: number): void
    {
        const T = SPIDER.LOOK.THREAD;
        this.thread.clear().fillStyle(T.COLOR, T.ALPHA).fillRect(Math.round(x), this.anchor.y, 1, Math.max(0, Math.round(top - this.anchor.y) + 1));
    }
}
