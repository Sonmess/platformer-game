import Phaser from 'phaser';
import { ASSETS, DEPTH, OWL_CHASE } from '../config/constants';
import { EV, events } from '../core/events';
import { OwlChase, type OwlChasePhase, type Point } from '../core/owlChase';
import { Snore } from '../systems/Snore';

/**
 * The owl asleep in its tree at the end of level 1 (M12 step 6): the tree (behind the cat), the boss's side-owl sprite
 * on the branch with its zZz, and `OwlChase` (src/core/owlChase.ts) moving it. The scene's cues (`cutscene:cue`) wake it
 * and send it diving; a skipped scene makes it vanish. Emits `owl:wake` (the hoot) and `owl:swoop` (off the branch).
 */
export class PerchOwl
{
    readonly logic: OwlChase;
    readonly sprite: Phaser.GameObjects.Sprite;
    readonly tree: Phaser.GameObjects.Image;
    private readonly snore: Snore;
    private flapMs = 0;
    private flap = false;

    constructor (scene: Phaser.Scene, perch: Point, brake: Point)
    {
        const T = ASSETS.OWL_TREE, A = ASSETS.OWL;
        // The tree stands on the ground under the branch: its branch point on the perch.
        this.tree = scene.add.image(perch.x - T.branch.x, perch.y - T.branch.y, T.key).setOrigin(0).setDepth(DEPTH.CLIMBABLES);
        const away = { x: perch.x + OWL_CHASE.LEAVE.DX, y: perch.y + OWL_CHASE.LEAVE.DY };
        this.logic = new OwlChase(perch, brake, away, {
            wakeMs: OWL_CHASE.WAKE_MS, hootMs: OWL_CHASE.HOOT_MS, diveMs: OWL_CHASE.DIVE_MS, brakeMs: OWL_CHASE.BRAKE_MS,
            leaveMs: OWL_CHASE.LEAVE_MS, dipPx: OWL_CHASE.DIP_PX, brakeBackPx: OWL_CHASE.BRAKE_BACK_PX
        });
        this.sprite = scene.add.sprite(perch.x, perch.y, A.key, A.frames.sleep)
            .setOrigin(0.5, A.feet / A.frameHeight).setScale(OWL_CHASE.SCALE).setDepth(DEPTH.PLAYER + 1);
        this.snore = new Snore(scene, DEPTH.EFFECTS, OWL_CHASE.HEAD);

        const onCue = ({ cue, skipped }: { cue: string; skipped: boolean }) => {
            if (cue !== OWL_CHASE.WAKE_CUE && cue !== OWL_CHASE.DIVE_CUE) return;
            if (skipped) this.logic.vanish();
            else if (cue === OWL_CHASE.WAKE_CUE) this.logic.wake();
            else if (cue === OWL_CHASE.DIVE_CUE) {
                this.logic.dive();
                events.emit(EV.OWL_SWOOP, { x: this.logic.x, y: this.logic.y });
            }
            this.draw();
        };
        events.on(EV.CUTSCENE_CUE, onCue);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => events.off(EV.CUTSCENE_CUE, onCue));
    }

    update (deltaMs: number): void
    {
        const entered: OwlChasePhase | null = this.logic.update(deltaMs);
        if (entered === 'hooting') events.emit(EV.OWL_WAKE, { x: this.logic.x, y: this.logic.y });
        this.flapMs += deltaMs;
        if (this.flapMs >= OWL_CHASE.FLAP_MS) { this.flapMs = 0; this.flap = !this.flap; }
        this.draw();
        this.snore.update(deltaMs, this.logic.phase === 'asleep' ? { x: this.sprite.x, y: this.sprite.y, flip: false } : null);
    }

    /** zZz letters in the air over it (test API). */
    get zzz (): number
    {
        return this.snore.count;
    }

    private draw (): void
    {
        const L = this.logic, F = ASSETS.OWL.frames;
        this.sprite.setVisible(L.phase !== 'gone');
        this.sprite.setPosition(Math.round(L.x), Math.round(L.y)).setFlipX(L.facing < 0);
        const frame = L.frame === 'fly' ? F.fly[this.flap ? 1 : 0] : F[L.frame];
        this.sprite.setFrame(frame);
    }
}
