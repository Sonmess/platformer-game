import Phaser from 'phaser';
import { DEPTH, TOAD } from '../config/constants';
import { EV, events } from '../core/events';
import type { Point } from '../core/firefly';
import { ToadTongue, type ToadPhase } from '../core/toad';
import { Enemy } from './Enemy';

/** What a toad may do to the firefly: see where it is (null = none to catch: dark, or no firefly) and douse it. */
export interface FireflyTarget
{
    at (): Point | null;
    douse (): void;
}

/**
 * The toad of the deep woods (M14 step 6; Tiled point `toad` = where it sits): `ToadTongue` (src/core/toad.ts) aims at
 * the firefly when it comes near, puffs up and shoots its tongue; a catch douses the firefly. Never hurts the cat. A meow
 * scares it (no tongue while scared), the claw drives it off; unlike the other enemies it is back on its spot after the
 * cat dies (`reset()`). Art from tools/night.mjs.
 */
export class Toad extends Enemy
{
    readonly spiky = false;
    readonly tongue = new ToadTongue(TOAD);
    private readonly spot: Point;
    private readonly lick: Phaser.GameObjects.Graphics;

    constructor (scene: Phaser.Scene, x: number, y: number, private readonly firefly: FireflyTarget | null)
    {
        super(scene, 'toad', x, y - TOAD.HEIGHT / 2, TOAD.WIDTH, TOAD.HEIGHT, TOAD.LOOK.KEYS.sit);
        this.spot = { x, y: y - TOAD.HEIGHT / 2 };
        this.body.setAllowGravity(false);
        this.body.moves = false;
        this.lick = scene.add.graphics().setDepth(DEPTH.PLAYER - 1);
        this.once(Phaser.GameObjects.Events.DESTROY, () => this.lick.destroy());
    }

    get phase (): ToadPhase
    {
        return this.tongue.phase;
    }

    /** It never hurts the cat. */
    override get harmful (): boolean
    {
        return false;
    }

    /** Where the tongue comes out: the front of its head. */
    get mouth (): Point
    {
        return { x: this.x + this.dir * TOAD.MOUTH.DX, y: this.body.bottom - TOAD.MOUTH.DY };
    }

    /** Back on its spot as at the start (the cat died): also after it was driven off. */
    reset (): void
    {
        this.scene.tweens.killTweensOf(this.sprite);
        this.gone = false;
        this.body.enable = true;
        this.sprite.setAlpha(1).setPosition(this.spot.x, this.spot.y + TOAD.HEIGHT / 2);
        this.sprite.anims.timeScale = 1;
        this.setPosition(this.spot.x, this.spot.y);
        this.body.reset(this.spot.x, this.spot.y);
        this.calm();
        this.tongue.reset();
        this.lick.clear();
    }

    /** A scene's cue (M14 step 11): it puffs up and licks at the firefly at once, wherever it is. False if there is none. */
    lickNow (): boolean
    {
        const at = this.firefly?.at();
        if (!at || this.gone) return false;
        this.dir = at.x < this.x ? -1 : 1;
        this.tongue.shootAt(at);
        events.emit(EV.TOAD_LICK, { x: this.x, y: this.y });
        return true;
    }

    protected move (deltaMs: number): void
    {
        const ev = this.tongue.update(deltaMs, this.mouth, this.firefly?.at() ?? null);
        if (ev === 'aim') {
            this.dir = this.tongue.target!.x < this.x ? -1 : 1;
            events.emit(EV.TOAD_AIM, { x: this.x, y: this.y });
        } else if (ev === 'shoot') {
            events.emit(EV.TOAD_LICK, { x: this.x, y: this.y });
        } else if (ev === 'hit') {
            const tip = this.tongue.tip(this.mouth);
            this.firefly?.douse();
            events.emit(EV.FIREFLY_DOUSE, { x: tip.x, y: tip.y });
        }
    }

    /** Scared: no aiming; a tongue already out comes back in. */
    protected override whileScared (deltaMs: number): void
    {
        this.tongue.stop();
        this.tongue.update(deltaMs, this.mouth, null);
    }

    protected show (sprite: Phaser.GameObjects.Sprite): void
    {
        const K = TOAD.LOOK.KEYS;
        sprite.stop().setTexture(this.scared ? K.scared : this.tongue.phase === 'aiming' ? K.puff : K.sit);
        // The tongue: a line from the mouth to the tip, a blob on the tip.
        this.lick.clear();
        if (this.tongue.reach <= 0) return;
        const m = this.mouth, tip = this.tongue.tip(m), L = TOAD.LOOK.TONGUE;
        this.lick.lineStyle(L.WIDTH, L.COLOR, 1).lineBetween(m.x, m.y, tip.x, tip.y)
            .fillStyle(L.COLOR, 1).fillRect(Math.round(tip.x) - 1, Math.round(tip.y) - 1, L.TIP, L.TIP);
    }

    protected showFleeing (sprite: Phaser.GameObjects.Sprite): void
    {
        sprite.stop().setTexture(TOAD.LOOK.KEYS.sit);
        this.lick.clear();
    }
}
