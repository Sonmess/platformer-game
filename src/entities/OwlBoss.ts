import Phaser from 'phaser';
import { ANIM, ASSETS, DEPTH, OWL_BOSS, OWL_STRIKE } from '../config/constants';
import { OwlBoss as OwlBossLogic, type ArenaSpan, type BossCat, type BossPace, type OwlBossPhase } from '../core/owlBoss';
import { FallingCone, type Box } from '../core/cone';
import { edgeArrow, type EdgeArrow } from '../core/owlStrike';
import { EV, events } from '../core/events';

/** What the owl needs of the world each step. */
export interface BossWorld
{
    cat: BossCat;
    /** The top of the first solid ground at or below `fromY` in column x (the level's bottom over a pit). */
    surfaceBelow (x: number, fromY: number): number;
    /** The cat's bottom (a swoop aimed ahead looks for the ground from its height). */
    catBottom: number;
    /** The camera's view (world px): the edge arrow while the owl is off it. */
    view: Box;
}

interface ConeView
{
    logic: FallingCone;
    sprite: Phaser.GameObjects.Sprite;
    shadow: Phaser.GameObjects.Ellipse;
}

/**
 * The owl boss (the dawn): an invisible hitbox positioned directly (no gravity) from `OwlBoss` in src/core/owlBoss.ts, the
 * side-owl sprite × OWL_BOSS.SCALE, a pulsing mark on the ground where it is about to strike, the arrow at the screen's
 * edge while it is off it before a swoop (the hill owl's), the pine cones it drops with their shadows, and the stars over
 * its head while it is dazed. Game starts the fight, feeds it the world, routes claw hits to `hit()`, a falling cone that
 * reaches the cat to its death, the finale to `flee()`, and resets it when the cat dies.
 */
export class OwlBossEntity extends Phaser.GameObjects.Rectangle
{
    declare body: Phaser.Physics.Arcade.Body;
    readonly logic: OwlBossLogic;
    readonly sprite: Phaser.GameObjects.Sprite;
    private readonly mark: Phaser.GameObjects.Ellipse;
    private readonly arrowShape: Phaser.GameObjects.Triangle;
    private readonly eyes: Phaser.GameObjects.Image;
    /** The cone in its talons (the throw). */
    private readonly held: Phaser.GameObjects.Sprite;
    private readonly tree: Phaser.GameObjects.Image;
    private readonly stars: Phaser.GameObjects.Sprite;
    readonly cones: ConeView[] = [];
    /** The edge arrow now (view px), or null. */
    arrow: EdgeArrow | null = null;
    private flapMs = 0;
    private frameFlip = false;
    /** A claw hit: the flash and the knock left (ms), and which way it was knocked. */
    private flashMs = 0;
    private knockDir = 0;
    /** A scene's pose (the hoot before the fight, cowering under the bird's pecks) and how long it is left. */
    private poseKind: 'hoot' | 'duck' | null = null;
    private poseMs = 0;

    /** `home` = its centre perched on the branch of its tree (2026-12-20), where it waits and comes back to after a death. */
    constructor (private readonly scene0: Phaser.Scene, arena: ArenaSpan, home: { x: number; y: number })
    {
        super(scene0, home.x, home.y, OWL_BOSS.WIDTH, OWL_BOSS.HEIGHT);
        const scene = scene0;
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setVisible(false);
        this.body.setAllowGravity(false);
        this.body.moves = false;
        this.logic = new OwlBossLogic(OWL_BOSS, arena, home);

        // Its tree: level 1's old dead tree (tools/exit.mjs), mirrored so the branch points into the arena; it stands on
        // the ground under the branch (the image is as tall as the ground is deep in the map: the `owlBoss` point is the perch).
        const T = ASSETS.OWL_TREE, treeW = scene.textures.get(T.key).getSourceImage().width;
        this.tree = scene.add.image(home.x - (treeW - T.branch.x), home.y + OWL_BOSS.FEET - T.branch.y, T.key)
            .setOrigin(0).setFlipX(true).setDepth(DEPTH.CLIMBABLES);
        const A = ASSETS.OWL;
        this.sprite = scene.add.sprite(home.x, home.y + OWL_BOSS.FEET, A.key, A.frames.sit)
            .setOrigin(0.5, A.feet / A.frameHeight).setScale(OWL_BOSS.SCALE).setDepth(DEPTH.PLAYER - 1);
        const M = OWL_BOSS.MARK;
        this.mark = scene.add.ellipse(0, 0, M.WIDTH, M.HEIGHT, M.COLOR, M.ALPHA).setDepth(DEPTH.PLATFORMS).setVisible(false);
        const AR = OWL_STRIKE.LOOK.ARROW;
        this.arrowShape = scene.add.triangle(0, 0, 0, 0, AR.LENGTH, AR.WIDTH / 2, 0, AR.WIDTH, AR.COLOR, AR.ALPHA)
            .setOrigin(0.5).setScrollFactor(0).setDepth(AR.DEPTH).setVisible(false);
        this.eyes = scene.add.image(0, 0, ASSETS.OWL_EYES.key).setScrollFactor(0).setDepth(AR.DEPTH).setVisible(false);
        this.held = scene.add.sprite(0, 0, ASSETS.CONE.key, 0).setOrigin(0.5, 0).setDepth(DEPTH.PLAYER - 2).setVisible(false);
        this.stars = scene.add.sprite(0, 0, ASSETS.OWL_DAZED.key, 0).setDepth(DEPTH.PLAYER).setVisible(false);
        this.stars.play(ANIM.OWL_DAZED);
        this.once(Phaser.GameObjects.Events.DESTROY, () => {
            for (const o of [this.tree, this.sprite, this.mark, this.arrowShape, this.eyes, this.held, this.stars]) o.destroy();
            this.clearCones();
        });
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

    get markVisible (): boolean
    {
        return this.mark.visible;
    }

    /** Touching it hurts the cat. */
    get harmful (): boolean
    {
        return this.logic.harmful;
    }

    /** A cone shows in its talons. */
    get carrying (): boolean
    {
        return this.held.visible;
    }

    /** Stars over its head (dazed). */
    get dazedShown (): boolean
    {
        return this.stars.visible;
    }

    /** The scenes' poses: eyes wide with a hoot before the fight, cowering under the pecks in the finale. */
    pose (kind: 'hoot' | 'duck'): void
    {
        this.poseKind = kind;
        this.poseMs = kind === 'hoot' ? OWL_BOSS.HOOT_MS : OWL_BOSS.DUCK_MS;
        if (kind === 'hoot') events.emit(EV.BOSS_HOOT, { x: this.logic.x, y: this.logic.y });
        this.place();
    }

    /** Where the bird lands on its head (dazed in the ground): its feet there. */
    get head (): { x: number; y: number }
    {
        return { x: this.logic.x, y: this.logic.y + OWL_BOSS.FEET - OWL_BOSS.HEAD_PX };
    }

    start (pace: BossPace): void
    {
        if (this.logic.phase !== 'waiting') return;
        this.logic.start(pace);
        events.emit(EV.BOSS_START, { hp: this.logic.hp });
    }

    update (deltaMs: number, w: BossWorld): void
    {
        const L = this.logic;
        const changed = L.update(deltaMs, w.cat, x => w.surfaceBelow(x, w.catBottom));
        const at = { x: L.x, y: L.y };
        switch (changed) {
            case 'locked': events.emit(EV.BOSS_LOCK, { x: L.target.x, y: L.ground }); break;
            case 'diving': events.emit(EV.BOSS_DIVE, at); break;
            case 'stuck': events.emit(EV.BOSS_LAND, { x: L.x, y: L.y + OWL_BOSS.FEET, stuck: true }); break;
            case 'warning': events.emit(EV.BOSS_SWOOP_WARN, { ...at, dir: L.dir }); break;
            case 'swoopLocked': events.emit(EV.BOSS_SWOOP_LOCK, { x: L.target.x, y: L.ground }); break;
            case 'swooping': events.emit(EV.BOSS_SWOOP, { ...at, dir: L.dir }); break;
            case 'throwing': events.emit(EV.BOSS_THROW, at); break;
            case 'defeated': this.body.enable = false; this.sprite.setVisible(false); break;
        }
        for (const d of L.takeDrops()) {
            const C = OWL_BOSS.CONE;
            const logic = new FallingCone(C, d, w.surfaceBelow(d.x, d.y));
            const sprite = this.scene0.add.sprite(d.x, d.y, ASSETS.CONE.key, 0).setDepth(DEPTH.PLAYER + 1);
            const shadow = this.scene0.add.ellipse(d.x, logic.ground - C.SHADOW.HEIGHT / 2, C.SHADOW.MIN_W, C.SHADOW.HEIGHT, C.SHADOW.COLOR, C.SHADOW.MIN_ALPHA)
                .setDepth(DEPTH.PLATFORMS);
            this.cones.push({ logic, sprite, shadow });
            events.emit(EV.BOSS_DROP, d);
        }
        for (const c of [...this.cones]) {
            if (c.logic.update(deltaMs)) {
                events.emit(EV.BOSS_CONE_LAND, { x: c.logic.x, y: c.logic.ground });
                this.removeCone(c);
                continue;
            }
            const sh = c.logic.shadow;
            // Tumbling as it falls: turned a quarter on every other quarter turn of its spin.
            const spin = c.logic.progress * OWL_BOSS.CONE_SPIN;
            c.sprite.setPosition(Math.round(c.logic.x), Math.round(c.logic.y)).setRotation(Math.round(spin / (Math.PI / 2)) * Math.PI / 2)
                .setFrame(Math.floor(spin / (Math.PI / 4)) % 2);
            c.shadow.setSize(sh.width, OWL_BOSS.CONE.SHADOW.HEIGHT).setDisplaySize(sh.width, OWL_BOSS.CONE.SHADOW.HEIGHT).setAlpha(sh.alpha);
        }
        this.flapMs += deltaMs;
        if (this.flapMs >= OWL_BOSS.FLAP_MS) { this.flapMs = 0; this.frameFlip = !this.frameFlip; }
        this.flashMs = Math.max(0, this.flashMs - deltaMs);
        this.poseMs = Math.max(0, this.poseMs - deltaMs);
        if (this.poseMs === 0) this.poseKind = null;
        this.arrow = L.comingIn ? edgeArrow({ x: L.x, y: L.y }, w.view, OWL_STRIKE.ARROW_INSET_PX, OWL_BOSS.ARROW_INSET_TOP_PX) : null;
        this.place();
    }

    /** Did a falling cone reach the cat's box since the last step? */
    conesHit (box: Box): boolean
    {
        return this.cones.some(c => c.logic.hits(box));
    }

    /** A claw reached it (from `fromX`): hurts it only while it is dazed in the ground. */
    hit (fromX: number): boolean
    {
        const L = this.logic;
        const result = L.hit();
        if (!result) return false;
        this.flashMs = OWL_BOSS.HIT_FLASH_MS;
        this.knockDir = L.x >= fromX ? 1 : -1;
        if (result === 'beaten') events.emit(EV.BOSS_BEATEN, { x: L.x, y: L.y });
        events.emit(EV.BOSS_HIT, { x: L.x, y: L.y, hp: L.hp, hits: L.hits, life: result !== 'hit' });
        this.place();
        return true;
    }

    /** The finale: beaten, it flies off (the walls open). */
    flee (): void
    {
        if (this.logic.phase !== 'beaten') return;
        this.logic.flee();
        events.emit(EV.BOSS_DEFEAT, { x: this.logic.x, y: this.logic.y });
        this.place();
    }

    /** The cat died: back to waiting at home, the life it is on whole again (a beaten owl stays beaten). */
    reset (): void
    {
        const before = this.logic.phase;
        this.logic.reset();
        this.clearCones();
        this.flashMs = 0;
        this.arrow = null;
        if (before !== this.logic.phase || this.logic.phase === 'waiting') events.emit(EV.BOSS_RESET, { hp: this.logic.hp });
        this.place();
    }

    private removeCone (c: ConeView): void
    {
        c.sprite.destroy();
        c.shadow.destroy();
        this.cones.splice(this.cones.indexOf(c), 1);
    }

    private clearCones (): void
    {
        for (const c of [...this.cones]) this.removeCone(c);
    }

    /** Hitbox, sprite, mark, arrow, held cone and stars from the logic. */
    private place (): void
    {
        const L = this.logic, A = ASSETS.OWL.frames;
        this.setPosition(L.x, L.y);
        this.body.reset(L.x, L.y);
        const knock = this.flashMs > 0 ? this.knockDir * OWL_BOSS.KNOCK_PX : 0;
        const sprite = this.sprite.setPosition(Math.round(L.x + knock), Math.round(L.y + OWL_BOSS.FEET)).setFlipX(L.dir < 0);
        let frame: number;
        switch (L.phase) {
            case 'waiting': frame = A.sit; break;
            case 'locked': frame = A.spot; break;
            case 'diving': frame = A.dive; break;
            case 'throwing': frame = A.carry[this.frameFlip ? 1 : 0]; break;
            case 'swooping': frame = A.swoop; break;
            case 'stuck':
            case 'beaten': frame = A.stuck; break;
            case 'hurt': frame = A.hurt; break;
            default: frame = A.fly[this.frameFlip ? 1 : 0];
        }
        if (this.poseKind === 'hoot') frame = A.spot;
        else if (this.poseKind === 'duck') frame = A.duck;
        sprite.setFrame(frame);
        if (this.flashMs > 0) sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); else sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
        // Hurt (a life lost): it blinks.
        const blink = L.phase === 'hurt' && Math.floor(L.elapsedMs / OWL_BOSS.HURT_BLINK_MS) % 2 === 1;
        sprite.setAlpha(blink ? 0.35 : 1);
        if (L.phase === 'fleeing') sprite.setAlpha(1 - Math.min(1, L.elapsedMs / OWL_BOSS.FLEE_MS));
        // The mark on the ground: from the lock until it strikes, pulsing.
        const mark = L.mark;
        this.mark.setVisible(mark !== null);
        if (mark) {
            const pulse = Math.floor(L.elapsedMs / OWL_BOSS.MARK.PULSE_MS) % 2 === 0;
            this.mark.setPosition(mark.x, mark.y - OWL_BOSS.MARK.HEIGHT / 2 + 1).setScale(pulse ? 1 : 0.8, 1);
        }
        // The edge arrow (owl eyes and a pointer) while it is off the screen before a swoop; pulsing once locked.
        const AR = OWL_STRIKE.LOOK.ARROW, arrow = this.arrow;
        this.arrowShape.setVisible(arrow !== null);
        this.eyes.setVisible(arrow !== null);
        if (arrow) {
            const pulse = L.phase === 'swoopLocked' && Math.floor(L.elapsedMs / AR.PULSE_MS) % 2 === 1;
            this.eyes.setPosition(Math.round(arrow.x), Math.round(arrow.y)).setAlpha(pulse ? 0.55 : 1);
            this.arrowShape.setPosition(Math.round(arrow.x + Math.cos(arrow.angle) * AR.POINTER_PX), Math.round(arrow.y + Math.sin(arrow.angle) * AR.POINTER_PX))
                .setRotation(arrow.angle);
        }
        // The cone in its talons.
        this.held.setVisible(L.carrying);
        if (L.carrying) this.held.setPosition(Math.round(L.x + L.dir * OWL_BOSS.HELD_DX), Math.round(L.y + OWL_BOSS.FEET + OWL_BOSS.HELD_DY));
        // Dazed: stars circling over its head (not while it cowers under the pecks).
        const dazed = (L.phase === 'stuck' || L.phase === 'beaten') && this.poseKind !== 'duck';
        this.stars.setVisible(dazed);
        if (dazed) this.stars.setPosition(Math.round(L.x), Math.round(L.y + OWL_BOSS.FEET - OWL_BOSS.STARS_ABOVE_PX));
    }
}
