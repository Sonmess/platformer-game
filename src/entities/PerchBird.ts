import Phaser from 'phaser';
import { ANIM, ASSETS, BIRD_PROP, DEPTH } from '../config/constants';
import { EV, events } from '../core/events';
import { BirdFlight, BirdWait, flightMs } from '../core/birdFlight';

/** How a bird behaves besides the scenes' cues (M15 step 9). */
export interface PerchBirdOptions
{
    present: boolean;                           // sitting on its perch from the start
    waits?: boolean;                            // waits for the cat, chirps and flies off by itself (BIRD_PROP.WAIT)
    leaveTo?: { dx: number; dy: number };       // where it flies off to (the next bird's perch, or down); default BIRD_PROP.LEAVE_TO
}

/**
 * The blue bird inside a level (M12 step 9): a Tiled point `bird` (where its feet rest; its name = its id), moved by the
 * little scenes' cues `<id>:in` (flies in and settles), `<id>:chirp`, `<id>:off` (flies away). A skipped cue puts it where
 * the scene would have left it. Never touches the cat. Emits `bird:chirp`.
 * M15 step 9: a bird that `waits` flies off by itself once the cat comes near (`BirdWait`); a bird with a `next` hands the
 * waiting on: when its flight is over, the next one is sitting on its perch (one bird all the way up the hill).
 */
export class PerchBird
{
    readonly logic: BirdFlight;
    readonly sprite: Phaser.GameObjects.Sprite;
    readonly wait: BirdWait | null;
    /** The bird that sits on its perch once this one's flight is over (M15 step 9). */
    next: PerchBird | null = null;
    private handedOn = false;
    private chirping = false;

    constructor (scene: Phaser.Scene, readonly id: string, perch: { x: number; y: number }, opts: PerchBirdOptions)
    {
        const B = BIRD_PROP;
        const leaveTo = opts.leaveTo ?? { dx: B.LEAVE_TO.DX, dy: B.LEAVE_TO.DY };
        this.logic = new BirdFlight(perch, {
            arriveMs: B.ARRIVE_MS, leaveMs: flightMs(leaveTo.dx, leaveTo.dy, B.WAIT.FLY_PX_S, B.LEAVE_MS), liftPx: B.LIFT_PX,
            arriveFrom: { dx: B.ARRIVE_FROM.DX, dy: B.ARRIVE_FROM.DY }, leaveTo
        }, opts.present);
        this.wait = opts.waits ? new BirdWait(perch, { nearX: B.WAIT.NEAR_X, nearY: B.WAIT.NEAR_Y, chirpMs: B.WAIT.CHIRP_MS }) : null;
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
            else if (what === B.CUE.CHIRP && !skipped) this.chirp();
            else if (what === B.CUE.PECK && !skipped) this.peck();
            this.handOn();
            this.draw();
        };
        events.on(EV.CUTSCENE_CUE, onCue);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(EV.CUTSCENE_CUE, onCue));
        this.draw();
    }

    /** `cat`: the cat's feet while it plays (null in a scene, dying): what a waiting bird waits for. */
    update (deltaMs: number, cat: { x: number; y: number } | null = null): void
    {
        const entered = this.logic.update(deltaMs);
        if (entered === 'perched') this.sprite.play(ANIM.BIRD_SIT);
        if (this.wait && this.logic.phase === 'perched') {
            const what = this.wait.update(deltaMs, cat);
            if (what === 'chirp') this.chirp();
            else if (what === 'off') this.logic.leave();
        }
        this.handOn();
        this.draw();
    }

    private chirp (): void
    {
        if (!this.logic.visible || this.logic.flying) return;
        this.chirping = true;
        this.sprite.play(ANIM.BIRD_CHIRP);
        events.emit(EV.BIRD_CHIRP, { x: this.logic.x, y: this.logic.y });
    }

    /** Pecks three times at what it sits on (the beaten owl's head, 2026-12-20). */
    private peck (): void
    {
        if (!this.logic.visible || this.logic.flying) return;
        this.chirping = true;
        this.sprite.play(ANIM.BIRD_PECK);
        events.emit(EV.BIRD_PECK, { x: this.logic.x, y: this.logic.y });
    }

    /** Its flight over: the next bird is there, on its perch. */
    private handOn (): void
    {
        if (this.handedOn || this.logic.phase !== 'gone' || !this.next) return;
        this.handedOn = true;
        this.next.logic.arrive(true);
        this.next.sprite.play(ANIM.BIRD_SIT);
        this.next.draw();
    }

    private draw (): void
    {
        const L = this.logic;
        this.sprite.setVisible(L.visible);
        this.sprite.setPosition(Math.round(L.x), Math.round(L.y)).setFlipX(L.facing < 0);
        if (L.flying && this.sprite.anims.currentAnim?.key !== ANIM.BIRD_FLY) this.sprite.play(ANIM.BIRD_FLY);
    }
}
