import Phaser from 'phaser';
import { ASSETS, DEPTH, OWL_BOSS } from '../config/constants';
import { OwlBoss as OwlBossLogic, type ArenaSpan, type OwlBossPhase } from '../core/owlBoss';
import { EV, events } from '../core/events';

/**
 * The owl boss (level 5): an invisible hitbox positioned directly (no gravity) from `OwlBoss` in src/core/owlBoss.ts, the
 * side-owl sprite × OWL_BOSS.SCALE, and a pulsing mark on the ground where it is about to dive. Game starts the fight,
 * feeds it the strike point under the cat, routes claw hits to `hit()` and resets it when the cat dies.
 */
export class OwlBossEntity extends Phaser.GameObjects.Rectangle
{
    declare body: Phaser.Physics.Arcade.Body;
    readonly logic: OwlBossLogic;
    readonly sprite: Phaser.GameObjects.Sprite;
    private readonly mark: Phaser.GameObjects.Ellipse;
    private flapMs = 0;
    private frameFlip = false;
    /** The phase before this step (to tell a landing from other ways into 'stuck' / 'rising'). */
    private lastPhase: OwlBossPhase = 'waiting';

    constructor (scene: Phaser.Scene, arena: ArenaSpan, home: { x: number; y: number })
    {
        super(scene, home.x, home.y, OWL_BOSS.WIDTH, OWL_BOSS.HEIGHT);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setVisible(false);
        this.body.setAllowGravity(false);
        this.body.moves = false;
        this.logic = new OwlBossLogic(OWL_BOSS, arena, home);

        const A = ASSETS.OWL;
        this.sprite = scene.add.sprite(home.x, home.y + OWL_BOSS.FEET, A.key, A.frames.sit)
            .setOrigin(0.5, A.feet / A.frameHeight).setScale(OWL_BOSS.SCALE).setDepth(DEPTH.PLAYER - 1);
        const M = OWL_BOSS.MARK;
        this.mark = scene.add.ellipse(0, 0, M.WIDTH, M.HEIGHT, M.COLOR, M.ALPHA).setDepth(DEPTH.PLATFORMS).setVisible(false);
        this.once(Phaser.GameObjects.Events.DESTROY, () => { this.sprite.destroy(); this.mark.destroy(); });
        this.place();
    }

    get phase (): OwlBossPhase
    {
        return this.logic.phase;
    }

    get hp (): number
    {
        return this.logic.hp;
    }

    /** Touching it hurts the cat. */
    get markVisible (): boolean
    {
        return this.mark.visible;
    }

    get harmful (): boolean
    {
        return this.logic.harmful;
    }

    start (): void
    {
        if (this.logic.phase !== 'waiting') return;
        this.logic.start();
        events.emit(EV.BOSS_START, { hp: this.logic.hp });
    }

    /** `strike`: where a dive at the cat would land (the owl's centre on the surface under the cat). */
    update (deltaMs: number, strike: { x: number; y: number }): void
    {
        const L = this.logic;
        const changed = L.update(deltaMs, strike);
        const at = { x: L.x, y: L.y };
        if (changed === 'locked') events.emit(EV.BOSS_LOCK, { x: L.target.x, y: L.target.y + OWL_BOSS.FEET });
        if (changed === 'diving') events.emit(EV.BOSS_DIVE, at);
        if ((changed === 'stuck' || changed === 'rising') && this.lastPhase === 'diving')
            events.emit(EV.BOSS_LAND, { x: L.x, y: L.y + OWL_BOSS.FEET, stuck: changed === 'stuck' });
        if (changed === 'defeated') { this.body.enable = false; this.sprite.setVisible(false); }
        this.lastPhase = L.phase;
        this.flapMs += deltaMs;
        if (this.flapMs >= OWL_BOSS.FLAP_MS) { this.flapMs = 0; this.frameFlip = !this.frameFlip; }
        this.place();
    }


    /** A claw reached it: hurts it only while its talons are stuck. */
    hit (): boolean
    {
        const L = this.logic;
        if (!L.hit()) return false;
        if (L.phase === 'fleeing') events.emit(EV.BOSS_DEFEAT, { x: L.x, y: L.y });
        else events.emit(EV.BOSS_HIT, { x: L.x, y: L.y, hp: L.hp });
        this.lastPhase = L.phase;
        this.place();
        return true;
    }

    /** The cat died: back to waiting at home with full lives (a won fight stays won). */
    reset (): void
    {
        const before = this.logic.phase;
        this.logic.reset();
        if (before !== this.logic.phase || this.logic.phase === 'waiting') events.emit(EV.BOSS_RESET, { hp: this.logic.hp });
        this.lastPhase = this.logic.phase;
        this.place();
    }

    /** Hitbox, sprite and mark from the logic. */
    private place (): void
    {
        const L = this.logic, A = ASSETS.OWL.frames;
        this.setPosition(L.x, L.y);
        this.body.reset(L.x, L.y);
        const sprite = this.sprite.setPosition(Math.round(L.x), Math.round(L.y + OWL_BOSS.FEET)).setFlipX(L.dir < 0);
        let frame: number;
        switch (L.phase) {
            case 'waiting': frame = A.sit; break;
            case 'locked': frame = A.spot; break;
            case 'diving': frame = A.fly[0]; break;
            case 'stuck': frame = A.stuck; break;
            case 'hurt': frame = A.hurt; break;
            default: frame = A.fly[this.frameFlip ? 1 : 0];
        }
        sprite.setFrame(frame);
        // Hurt or rising from it: it blinks (it cannot be hit again until it is back up).
        const blink = L.phase === 'hurt' && Math.floor(L.elapsedMs / OWL_BOSS.HURT_BLINK_MS) % 2 === 1;
        sprite.setAlpha(blink ? 0.35 : 1);
        if (L.phase === 'fleeing') sprite.setAlpha(1 - Math.min(1, L.elapsedMs / OWL_BOSS.FLEE_MS));
        // The mark on the ground: from the lock until it lands, pulsing.
        const marking = L.phase === 'locked' || L.phase === 'diving';
        this.mark.setVisible(marking);
        if (marking) {
            const pulse = Math.floor(L.elapsedMs / OWL_BOSS.MARK.PULSE_MS) % 2 === 0;
            this.mark.setPosition(L.target.x, L.target.y + OWL_BOSS.FEET - OWL_BOSS.MARK.HEIGHT / 2 + 1).setScale(pulse ? 1 : 0.8, 1);
        }
    }
}
