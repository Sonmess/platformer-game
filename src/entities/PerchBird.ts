import Phaser from 'phaser';
import { ANIM, ASSETS, BIRD_PROP, DEPTH } from '../config/constants';
import { EV, events } from '../core/events';
import { BirdFlight } from '../core/birdFlight';

/**
 * The blue bird inside a level (M12 step 9): a Tiled point `bird` (where its feet rest; its name = its id), moved by the
 * little scenes' cues `<id>:in` (flies in and settles), `<id>:chirp`, `<id>:off` (flies away). A skipped cue puts it where
 * the scene would have left it. Never touches the cat. Emits `bird:chirp`.
 */
export class PerchBird
{
    readonly logic: BirdFlight;
    readonly sprite: Phaser.GameObjects.Sprite;
    private chirping = false;

    constructor (scene: Phaser.Scene, readonly id: string, perch: { x: number; y: number }, present: boolean)
    {
        const B = BIRD_PROP;
        this.logic = new BirdFlight(perch, {
            arriveMs: B.ARRIVE_MS, leaveMs: B.LEAVE_MS, liftPx: B.LIFT_PX,
            arriveFrom: { dx: B.ARRIVE_FROM.DX, dy: B.ARRIVE_FROM.DY }, leaveTo: { dx: B.LEAVE_TO.DX, dy: B.LEAVE_TO.DY }
        }, present);
        this.sprite = scene.add.sprite(perch.x, perch.y, ASSETS.BIRD.key, ASSETS.BIRD.FRAME.sit)
            .setOrigin(0.5, 1).setDepth(DEPTH.PLAYER - 1);
        this.sprite.play(this.logic.flying ? ANIM.BIRD_FLY : ANIM.BIRD_SIT);
        this.sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            if (!this.chirping) return;
            this.chirping = false;
            if (!this.logic.flying) this.sprite.play(ANIM.BIRD_SIT);
        });

        const onCue = ({ cue, skipped }: { cue: string; skipped: boolean }) => {
            const [who, what] = cue.split(':');
            if (who !== id) return;
            if (what === B.CUE.IN) this.logic.arrive(skipped);
            else if (what === B.CUE.OFF) this.logic.leave(skipped);
            else if (what === B.CUE.CHIRP && !skipped && this.logic.visible && !this.logic.flying) {
                this.chirping = true;
                this.sprite.play(ANIM.BIRD_CHIRP);
                events.emit(EV.BIRD_CHIRP, { x: this.logic.x, y: this.logic.y });
            }
            this.draw();
        };
        events.on(EV.CUTSCENE_CUE, onCue);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(EV.CUTSCENE_CUE, onCue));
        this.draw();
    }

    update (deltaMs: number): void
    {
        const entered = this.logic.update(deltaMs);
        if (entered === 'perched') this.sprite.play(ANIM.BIRD_SIT);
        this.draw();
    }

    private draw (): void
    {
        const L = this.logic;
        this.sprite.setVisible(L.visible);
        this.sprite.setPosition(Math.round(L.x), Math.round(L.y)).setFlipX(L.facing < 0);
        if (L.flying && this.sprite.anims.currentAnim?.key !== ANIM.BIRD_FLY) this.sprite.play(ANIM.BIRD_FLY);
    }
}
