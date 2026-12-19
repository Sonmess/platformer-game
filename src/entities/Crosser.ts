import Phaser from 'phaser';
import { ANIM, CROSSER, DEPTH, SLED_ART, sledArtKey } from '../config/constants';
import { EV, events } from '../core/events';
import { Crosser, type CrosserBox, type CrosserKind, type CrosserPhase } from '../core/crosser';

/**
 * An animal on the sled track (M16 step 7; a Tiled point `crosser` on the ground, property `kind`). Drawn (step 8,
 * SLED_ART.ANIMALS): it runs in from behind the track growing, then runs along the track toward the sled and back
 * (2026-12-19), turned the way it runs, and leaps off up and away, fading. The logic is `Crosser` in
 * src/core/crosser.ts; Game sends it out, tells it of meows, asks `hits()` with the sled's box and resets it on a respawn.
 */
export class CrosserEntity
{
    readonly life: Crosser;
    private readonly body: Phaser.GameObjects.Sprite;

    /** @param groundAt the ground's y under an x on its way along the track. */
    constructor (scene: Phaser.Scene, kind: CrosserKind, x: number, y: number, groundAt: (x: number) => number)
    {
        const size = CROSSER.SIZE[kind];
        this.life = new Crosser(CROSSER, kind, size, CROSSER.GAIT[kind], x, y, groundAt);
        this.body = scene.add.sprite(x, y, sledArtKey(SLED_ART.ANIMALS[kind].key), 0).setOrigin(0.5, 1).setDepth(DEPTH.PLATFORMS);
        this.draw();
    }

    get phase (): CrosserPhase
    {
        return this.life.phase;
    }

    /** One frame: a sled coming (its front, speed) sends it out; its time runs on. */
    update (dtS: number, front: number, vx: number): void
    {
        const life = this.life;
        if (life.triggers(front, vx)) {
            life.start();
            events.emit(EV.CROSSER_ENTER, { x: life.x, y: life.y, kind: life.kind });
        }
        life.update(dtS);
        this.draw();
    }

    /** Off it leaps (a meow it heard, or the sled bumped it). */
    leave (scared: boolean): void
    {
        if (this.life.leave(scared)) events.emit(EV.CROSSER_FLEE, { x: this.life.x, y: this.life.y, kind: this.life.kind, scared });
        this.draw();
    }

    hits (sled: CrosserBox, inset: number): boolean
    {
        return this.life.hits(sled, inset);
    }

    /** Waiting off the track again (the cat respawned). */
    reset (): void
    {
        this.life.reset();
        this.draw();
    }

    destroy (): void
    {
        this.body.destroy();
    }

    private draw (): void
    {
        const life = this.life, L = CROSSER.LOOK;
        const p: CrosserPhase = life.phase;
        if (p === 'waiting' || p === 'gone') { this.body.setVisible(false).stop(); return; }
        const run = life.kind === 'hare' ? ANIM.HARE_HOP : ANIM.DEER_RUN;
        if (p === 'fleeing') {
            const f = life.fled;
            this.body.setVisible(true).setScale(1).setAlpha(1 - f).setFlipX(true).play(run, true)
                .setPosition(life.x + L.BACK_PX * f, life.y - L.LEAP_PX * 4 * f * (1 - f));
            return;
        }
        const o = life.out;
        this.body.setVisible(true).setPosition(life.x, life.y).setScale(L.FROM_SCALE + (1 - L.FROM_SCALE) * o).setAlpha(0.3 + 0.7 * o)
            .setFlipX(life.dir === 1).play(run, true);       // the art faces left, toward the sled
    }
}
