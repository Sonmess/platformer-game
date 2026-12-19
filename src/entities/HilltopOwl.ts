import Phaser from 'phaser';
import { ASSETS, DEPTH, HILL } from '../config/constants';
import { EV, events } from '../core/events';
import { BirdFlight } from '../core/birdFlight';

/**
 * An owl on a dry tree of the hill (M15 step 9): a Tiled point `owl-perch` (its feet on the branch) named `name`; its
 * cues are `<name>-land` / `-hoot` / `-off` (the hilltop's owl, 'owl': HILL.OWL.CUE). Away until `land` flies it in
 * from behind the cat (BirdFlight with HILL.OWL's timing), or there from the start (bool `perched`: the one waiting at
 * the slope's foot, 2026-12-18); `hoot` = eyes wide and the hoot (`owl:hoot`), `off` = off up the hill / toward the
 * woods beyond it. On the perch it faces the cat. A skipped cue puts it where the scene would have left it (gone). The
 * boss's side-owl sheet (ASSETS.OWL).
 */
export class HilltopOwl
{
    readonly logic: BirdFlight;
    readonly sprite: Phaser.GameObjects.Sprite;
    private flapMs = 0;
    private flap = false;
    private hootMs = 0;
    private faceCat: 1 | -1 = -1;

    constructor (scene: Phaser.Scene, readonly name: string, perch: { x: number; y: number }, perched = false)
    {
        const O = HILL.OWL, A = ASSETS.OWL;
        this.logic = new BirdFlight(perch, {
            arriveMs: O.ARRIVE_MS, leaveMs: O.LEAVE_MS, liftPx: O.LIFT_PX,
            arriveFrom: { dx: O.ARRIVE_FROM.DX, dy: O.ARRIVE_FROM.DY }, leaveTo: { dx: O.LEAVE_TO.DX, dy: O.LEAVE_TO.DY }
        }, perched);
        this.sprite = scene.add.sprite(perch.x, perch.y, A.key, A.frames.sit)
            .setOrigin(0.5, A.feet / A.frameHeight).setScale(O.SCALE).setDepth(DEPTH.PLAYER - 1).setVisible(perched);

        const onCue = ({ cue, skipped }: { cue: string; skipped: boolean }) => {
            if (cue === `${name}-${O.CUE_SUFFIX.LAND}`) this.logic.arrive(skipped);
            else if (cue === `${name}-${O.CUE_SUFFIX.OFF}`) this.logic.leave(skipped);
            else if (cue === `${name}-${O.CUE_SUFFIX.HOOT}` && !skipped && this.logic.phase === 'perched') {
                this.hootMs = O.HOOT_MS;
                events.emit(EV.OWL_HOOT, { side: 0, z: 0 });
            }
            this.draw();
        };
        events.on(EV.CUTSCENE_CUE, onCue);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(EV.CUTSCENE_CUE, onCue));
    }

    /** `catX`: where the cat is, so the owl on its branch looks at it. */
    update (deltaMs: number, catX: number): void
    {
        this.logic.update(deltaMs);
        this.faceCat = catX < this.logic.perch.x ? -1 : 1;
        this.hootMs = Math.max(0, this.hootMs - deltaMs);
        this.flapMs += deltaMs;
        if (this.flapMs >= HILL.OWL.FLAP_MS) { this.flapMs = 0; this.flap = !this.flap; }
        this.draw();
    }

    /** The frame it shows: flying, hooting (eyes wide) or sitting. */
    get frame (): 'fly' | 'spot' | 'sit'
    {
        return this.logic.flying ? 'fly' : this.hootMs > 0 ? 'spot' : 'sit';
    }

    get facing (): 1 | -1
    {
        return this.logic.phase === 'perched' ? this.faceCat : this.logic.facing;
    }

    private draw (): void
    {
        const L = this.logic, F = ASSETS.OWL.frames;
        this.sprite.setVisible(L.visible);
        this.sprite.setPosition(Math.round(L.x), Math.round(L.y)).setFlipX(this.facing < 0);
        this.sprite.setFrame(this.frame === 'fly' ? F.fly[this.flap ? 1 : 0] : F[this.frame]);
    }
}
