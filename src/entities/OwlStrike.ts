import Phaser from 'phaser';
import { ASSETS, DEPTH, OWL_STRIKE, PLAYER } from '../config/constants';
import { OwlStrike as OwlStrikeLogic, edgeArrow, strikeLook, type Box, type EdgeArrow, type OwlStrikePhase, type StrikeInput } from '../core/owlStrike';
import { EV, events } from '../core/events';

/**
 * The owl attacking from afar on the hill (M15 step 4): `OwlStrike` from src/core/owlStrike.ts drawn with the boss's side
 * owl (step 6, `strikeLook()`): its dark silhouette small behind the terrain while it circles, growing as it flies up off
 * the screen (since 2026-12-22, as the dawn boss's swoop), the swoop with talons out tilted along its path, flapping off; a
 * mark on its target (faint while it aims, pulsing once locked), and owl eyes with a pointer at the view's edge pointing
 * at the owl while it is out of view (step 5; also as it pulls away from an attack it called off, fading).
 * Not an `Enemy`: no meow wave reach, no claw. Game feeds it the cat and hurts the cat on `sweptHits()`; it emits the
 * owl's events.
 */
export class OwlStrikeEntity
{
    readonly logic = new OwlStrikeLogic(OWL_STRIKE);
    readonly sprite: Phaser.GameObjects.Sprite;
    private readonly mark: Phaser.GameObjects.Ellipse;
    private readonly arrowShape: Phaser.GameObjects.Triangle;
    readonly eyes: Phaser.GameObjects.Image;
    /** A pale disc behind the eyes (the night sky is dark). */
    private readonly halo: Phaser.GameObjects.Arc;
    private flapMs = 0;
    private flap = false;
    private facing: 1 | -1 = 1;
    /** The edge arrow now (view px), or null. */
    arrow: EdgeArrow | null = null;
    private lastPhase: OwlStrikePhase = 'away';

    constructor (scene: Phaser.Scene)
    {
        const L = OWL_STRIKE.LOOK;
        this.sprite = scene.add.sprite(0, 0, ASSETS.OWL.key, ASSETS.OWL.frames.far).setVisible(false);
        this.mark = scene.add.ellipse(0, 0, L.MARK.WIDTH, L.MARK.HEIGHT, L.MARK.COLOR, L.MARK.ALPHA).setDepth(DEPTH.PLATFORMS).setVisible(false);
        // Pointing right (turned about its centre toward the owl); fixed to the screen.
        const A = L.ARROW;
        this.arrowShape = scene.add.triangle(0, 0, 0, 0, A.LENGTH, A.WIDTH / 2, 0, A.WIDTH, A.COLOR, A.ALPHA)
            .setOrigin(0.5).setScrollFactor(0).setDepth(A.DEPTH).setVisible(false);
        const TL = L.TELL;
        this.halo = scene.add.circle(0, 0, TL.HALO.RADIUS, TL.HALO.COLOR, TL.HALO.ALPHA).setScrollFactor(0).setDepth(A.DEPTH).setVisible(false);
        this.eyes = scene.add.image(0, 0, ASSETS.OWL_EYES.key).setScale(TL.EYES_SCALE).setScrollFactor(0).setDepth(A.DEPTH).setVisible(false);
    }

    get phase (): OwlStrikePhase
    {
        return this.logic.phase;
    }

    get markVisible (): boolean
    {
        return this.mark.visible;
    }

    update (deltaMs: number, input: StrikeInput): void
    {
        const L = this.logic, before = this.lastPhase;
        const entered = L.update(deltaMs, input);
        const at = { x: L.x, y: L.y };
        if (entered === 'departing') events.emit(EV.OWL_WARN, at);         // the hoot: it sets off
        else if (entered === 'locked') events.emit(EV.OWL_LOCK, { ...L.target });
        else if (entered === 'swooping') events.emit(EV.OWL_STRIKE, { ...at, dir: L.dir, target: { ...L.target } });
        else if (entered === 'leaving' && before === 'swooping' && !L.struck) events.emit(EV.OWL_MISS, at);
        this.lastPhase = L.phase;
        if (entered === 'leaving' && L.gaveUp) events.emit(EV.OWL_GIVE_UP, at);
        this.flapMs += deltaMs;
        if (this.flapMs >= OWL_STRIKE.LOOK.FLAP_MS) { this.flapMs = 0; this.flap = !this.flap; }
        const from = L.comingFrom;
        this.arrow = from ? edgeArrow(from, input.view, OWL_STRIKE.LOOK.TELL.INSET_PX, OWL_STRIKE.ARROW_INSET_TOP_PX) : null;
        this.place();
    }

    /** A meow: scares it off from the moment it sets off until the lock is over. */
    scare (): boolean
    {
        if (!this.logic.scare()) return false;
        events.emit(EV.OWL_SCARE, { x: this.logic.x, y: this.logic.y });
        this.lastPhase = this.logic.phase;
        this.place();
        return true;
    }

    /** Its swoop passed through the cat's box since the last step. */
    sweptHits (box: Box): boolean
    {
        return this.logic.harmful && this.logic.sweptHits(box);
    }

    /** The cat came back at a checkpoint: the owl stays away a while. */
    reset (): void
    {
        this.logic.reset();
        this.arrow = null;
        this.lastPhase = this.logic.phase;
        this.place();
    }

    private place (): void
    {
        const L = this.logic, LK = OWL_STRIKE.LOOK, M = LK.MARK, F = ASSETS.OWL.frames;
        const look = strikeLook(L, OWL_STRIKE, LK);
        // Facing: the way it circles while far off (from its last step), the swoop's way after the lock.
        const dx = L.x - L.prev.x;
        if (look.front) this.facing = L.dir;
        else if (Math.abs(dx) > 0.01) this.facing = dx > 0 ? 1 : -1;
        const s = this.sprite.setVisible(look.frame !== null);
        if (look.frame) {
            const frame = look.frame === 'far' ? F.far : look.frame === 'swoop' ? F.swoop : look.frame === 'scared' ? F.scared : F.fly[this.flap ? 1 : 0];
            s.setFrame(frame).setScale(look.scale).setAlpha(look.alpha).setDepth(look.front ? DEPTH.EFFECTS : LK.FAR.DEPTH)
                .setFlipX(this.facing < 0).setPosition(Math.round(L.x), Math.round(L.y));
            // The swoop tilts along its path (nose down coming in, up going out).
            const vx = L.x - L.prev.x, vy = L.y - L.prev.y;
            const tilt = look.frame === 'swoop' && (vx !== 0 || vy !== 0) ? Math.atan2(vy, Math.abs(vx)) : 0;
            s.setRotation(Math.max(-LK.TILT_MAX, Math.min(LK.TILT_MAX, tilt)) * this.facing);
        }
        const A = LK.ARROW, arrow = this.arrow;
        this.arrowShape.setVisible(arrow !== null);
        this.eyes.setVisible(arrow !== null);
        this.halo.setVisible(arrow !== null);
        if (arrow) {
            this.eyes.setPosition(Math.round(arrow.x), Math.round(arrow.y));
            this.halo.setPosition(Math.round(arrow.x), Math.round(arrow.y));
            const pulse = L.phase === 'locked' && Math.floor(L.elapsedMs / A.PULSE_MS) % 2 === 1;
            // Pulling away from an attack it called off: the eyes fade with it.
            const fade = L.phase === 'leaving' ? look.alpha : 1;
            this.eyes.setAlpha((pulse ? 0.55 : 1) * fade);
            this.halo.setAlpha(LK.TELL.HALO.ALPHA * (pulse ? 0.6 : 1) * fade);
            this.arrowShape.setAlpha(A.ALPHA * fade);
            const out = LK.TELL.HALO.RADIUS + A.LENGTH / 2;         // just outside the halo
            this.arrowShape.setPosition(Math.round(arrow.x + Math.cos(arrow.angle) * out), Math.round(arrow.y + Math.sin(arrow.angle) * out))
                .setRotation(arrow.angle);
        }
        this.mark.setVisible(L.marking);
        if (L.marking) {
            const locked = L.phase !== 'warning';
            const pulse = locked && Math.floor(L.elapsedMs / M.PULSE_MS) % 2 === 1;
            // At the target's feet (on the ground under a running cat, as the boss's mark; in the air by a climbing one).
            const feet = L.target.y + PLAYER.HEIGHT / 2 - M.HEIGHT / 2 + 1;
            this.mark.setPosition(Math.round(L.target.x), Math.round(feet)).setAlpha(locked ? M.ALPHA : M.AIM_ALPHA).setScale(pulse ? 0.8 : 1, 1);
        }
    }
}
