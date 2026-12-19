import Phaser from 'phaser';
import { ANIM, ASSETS, CLAW, CLIMB, DEATH, DEPTH, MEOW, PHYSICS, PLAYER, PLAYER_FEEL, POWER, RUN_ANIM_THRESHOLD, SLED, SLED_ART, TILE, WIND, sledArtKey } from '../config/constants';
import { EV, events } from '../core/events';
import { JumpAssist, extraGravity } from '../core/jump';
import type { ClawSwipe } from '../core/claw';
import { atTop, climbVelocity, launchVelocity, pastBottom, wantsGrab, zoneAt, zoneCentreX, type Box, type ClimbZone } from '../core/climb';
import { Cooldown, type MeowWave } from '../core/meow';
import type { InputSnapshot } from '../systems/Input';
import { Sled, type SledEvent, type SledSurface } from '../core/sled';
import type { SlopeGrid } from '../core/slope';

/** Anything solid the cat can stand on that is a body, not a tile (moving and crumbling platforms). */
export interface Rideable
{
    body: Phaser.Physics.Arcade.Body;
    /** Top-left corner as drawn, in whole pixels. */
    readonly drawX: number;
    readonly drawY: number;
}

/**
 * The player's physics hitbox (an invisible rectangle). The visible cat is a separate sprite that
 * follows the hitbox after each physics step, so animation and later squash & stretch never touch
 * the simulation.
 */
export class Player extends Phaser.GameObjects.Rectangle
{
    declare body: Phaser.Physics.Arcade.Body;
    /** 1 = right, -1 = left; last horizontal input direction. */
    facing: 1 | -1 = 1;
    private wasOnGround = false;
    private lastVy = 0;
    /** The current jump has already been cut short (cut only once per jump). */
    private cut = true;
    private readonly jump = new JumpAssist(PLAYER_FEEL.coyoteTime, PLAYER_FEEL.jumpBuffer);
    readonly sprite: Phaser.GameObjects.Sprite;
    /** Kept across respawns, so the HUD's refill bar stays in sync. */
    readonly meowCooldown = new Cooldown(MEOW.COOLDOWN_MS);
    private meowPoseMs = 0;
    readonly clawCooldown = new Cooldown(CLAW.COOLDOWN_MS);
    private clawPoseMs = 0;
    /**
     * The moving platform under the cat after the latest physics step (null if none), and the one found
     * during the step in progress. Per physics step, not per frame: on fast screens many frames run no step.
     */
    private standingOn: Rideable | null = null;
    private contact: Rideable | null = null;
    /** Knocked out: the death animation plays, the body is off (no collisions), the controls do nothing. */
    dying = false;
    private invulnerableMs = 0;
    /** After a respawn the arrows are ignored until both are let go (a held arrow must not walk into the pit again). */
    awaitingRelease = false;
    /** Puffed up by a yarn ball: a hit only shrinks it (see Game.killPlayer). The hitbox does not change. */
    big = false;
    /** The level's vines and trunks (set by Game). */
    climbables: readonly ClimbZone[] = [];
    /** The vine or trunk the cat holds on to (null = not climbing). Gravity is off while climbing. */
    climbingOn: ClimbZone | null = null;
    /** After letting go, no new grab until this runs out. */
    private regrabMs = 0;
    /** Distance climbed since the last climbing step (sound, bits). */
    private climbedPx = 0;
    /** An animation a little scene puts on the cat (sleeping, stretching …) instead of its own; null = its own. */
    pose: string | null = null;
    /** × the run speed (a scene makes the cat dash, M12): its top speed and how fast it gets there. */
    sprint = 1;
    private shownPose: string | null = null;
    /** Sliding down a rock in a scene (level 2's opening): the slope's angle (degrees) the sprite is tilted by; null = not. */
    slideAngle: number | null = null;
    /**
     * A gust's push (px/s, + = right; set by Game each frame from the wind zone the cat is in, M15 step 7). Moves the cat
     * each physics step on top of its own running, so it never adds momentum: when the gust dies, so does the push.
     */
    wind = 0;
    /** Whether the cat's box moved `dx` px sideways would end up in a wall (set by Game; walls stop the push). */
    windBlocked: ((box: Box, dx: number) => boolean) | null = null;
    /**
     * On a sled (M16 step 3, src/core/sled.ts): the sled moves the cat, not Arcade (gravity off, the ground collider skips
     * it, Game asks `sled`); ← brakes, → pushes, the meow still works, the claw does not. null = on its paws.
     */
    sled: Sled | null = null;
    /** The sled as drawn (SLED_ART). */
    private sledArt: Phaser.GameObjects.Image | null = null;
    /** Braking on the sled this frame (← on the ground, moving): the cat leans back, a paw dragging. */
    private sledBraking = false;
    /** Braking on the sled now (SledFx sprays snow off the front). */
    get braking (): boolean { return this.sled !== null && this.sledBraking; }

    constructor (scene: Phaser.Scene, x: number, y: number)
    {
        super(scene, x, y, PLAYER.WIDTH, PLAYER.HEIGHT);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setVisible(false);

        // Feet are on the frame's bottom row, so anchor the sprite at the hitbox bottom centre.
        this.sprite = scene.add.sprite(x, y, ASSETS.CAT.idle.key).setOrigin(0.5, 1).setDepth(DEPTH.PLAYER);
        this.sprite.play(ANIM.CAT_IDLE);
        // POST_UPDATE runs after Arcade has moved the body for this frame (no one-frame lag).
        scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncSprite, this);
        const world = scene.physics.world;
        world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.countStep, this);
        this.once(Phaser.GameObjects.Events.DESTROY, () => {
            scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncSprite, this);
            world.off(Phaser.Physics.Arcade.Events.WORLD_STEP, this.countStep, this);
            this.sprite.destroy();
            this.sledArt?.destroy();
        });
        this.body.setCollideWorldBounds(true);
        this.body.setMaxVelocity(PLAYER_FEEL.runSpeed, PLAYER_FEEL.maxFallSpeed);
    }

    get climbing (): boolean
    {
        return this.climbingOn !== null;
    }

    get onGround (): boolean
    {
        if (this.sled) return this.sled.onGround;
        // Tiles set blocked.down (kept between steps); a moving platform (another body) only reports in its
        // collider callback, so remember whether the latest physics step found the cat on one.
        return this.body.blocked.down || this.standingOn !== null;
    }

    /** WORLD_STEP comes after the colliders: whatever they reported is the state until the next step. */
    private countStep (stepS: number): void
    {
        this.standingOn = this.contact;
        this.contact = null;
        this.blow(stepS);
    }

    /**
     * The wind's push for one physics step (after the colliders, so a wall stops it before the cat is inside it). The
     * body is moved directly: Arcade hands the move to the hitbox at the frame's end, as it does its own.
     */
    private blow (stepS: number): void
    {
        if (this.wind === 0 || this.dying || this.climbingOn || this.sled || !this.body.enable) return;
        const dx = this.wind * stepS;
        if (this.windBlocked?.(this.box, dx)) return;
        this.body.x += dx;
        this.body.updateCenter();
    }

    /**
     * Called from a platform collider; returns whether the cat stands on top of it (during a physics step).
     * The cat takes the platform's vertical speed, so it rides instead of falling a little each frame on the way
     * down or being flung off when the platform slows at the top. (A jump sets its own speed later this frame.)
     */
    standOnPlatform (platform: Rideable): boolean
    {
        if (this.body.bottom > platform.body.top + 1) return false;   // side or head bump, not standing
        this.contact = platform;
        this.body.setVelocityY(platform.body.velocity.y);
        return true;
    }

    /** The sprite's resting scale (Effects squashes and stretches around it). */
    get baseScale (): number
    {
        return this.big ? POWER.BIG_SCALE : 1;
    }

    /** Picked up a yarn ball: puff up. */
    grow (): void
    {
        this.big = true;
        this.sprite.setScale(this.baseScale);
    }

    /** Hit while big: back to the small cat, briefly invulnerable, no life lost. */
    shrink (): void
    {
        this.big = false;
        this.sprite.setScale(this.baseScale);
        this.invulnerableMs = POWER.HURT_INVULNERABLE_MS;
    }

    /** Just respawned (or shrunk): spikes and enemies do not hurt (falling into a pit still does). */
    get invulnerable (): boolean
    {
        return this.invulnerableMs > 0;
    }

    /** Knocked out: stop where it is and switch the body off; Effects animates the sprite, Game respawns it. */
    die (): void
    {
        this.dying = true;
        this.climbingOn = null;
        this.sled = null;           // the sled stays where it was; Game puts the cat on it again at the respawn
        this.body.setAllowGravity(true);
        this.meowPoseMs = 0;
        this.clawPoseMs = 0;
        this.body.stop();
        this.body.enable = false;
        this.standingOn = this.contact = null;
    }

    update (input: InputSnapshot, deltaMs: number): void
    {
        const body = this.body;
        this.invulnerableMs = Math.max(0, this.invulnerableMs - deltaMs);
        this.regrabMs = Math.max(0, this.regrabMs - deltaMs);
        if (this.awaitingRelease && !input.left && !input.right) this.awaitingRelease = false;
        const steer = !this.awaitingRelease;
        const dir = steer ? (input.right ? 1 : 0) - (input.left ? 1 : 0) : 0;
        if (this.sled) {
            this.ride(input, dir, deltaMs);
            return;
        }

        // Climbing: a vine or trunk within reach; up grabs it (and does not jump there), a trunk also catches a jump.
        const reachable = zoneAt(this.climbables, this.box, CLIMB.SIDE_MARGIN_PX, CLIMB.REACH_PX);
        if (reachable && !this.climbing && this.regrabMs === 0
            && wantsGrab({ kind: reachable.kind, up: input.up, onGround: this.onGround, dir, dx: zoneCentreX(reachable) - body.center.x })) {
            this.grab(reachable);
        }
        if (this.climbing) this.climb(input, dir, deltaMs);
        const nearClimbable = this.climbing || reachable !== null;
        const onGround = this.onGround;

        // Horizontal: acceleration while held, drag to stop; weaker in the air. Held by the paws: none of it.
        if (this.climbing) {
            body.setAcceleration(0, 0);
            body.setDrag(0, 0);
            this.jump.reset();
        } else if (dir !== 0) {
            this.facing = dir > 0 ? 1 : -1;
            body.setMaxVelocityX(PLAYER_FEEL.runSpeed * this.sprint);
            if (onGround && Math.sign(body.velocity.x) === -dir) body.setVelocityX(0); // snap-turn
            body.setAccelerationX(dir * PHYSICS.groundAccel * this.sprint * (onGround ? 1 : PLAYER_FEEL.airControl));
            body.setDragX(0);
        } else {
            body.setAccelerationX(0);
            body.setDragX(PHYSICS.groundDecel * (onGround ? 1 : PLAYER_FEEL.airDragMult));
        }

        // Jump with coyote time and buffer. At a vine or trunk up climbs, so only the jump button jumps there.
        if (!this.climbing && this.jump.update(deltaMs / 1000, onGround, nearClimbable ? input.jumpButtonPressed : input.jumpPressed)) {
            body.setVelocityY(PHYSICS.jumpVelocity);
            events.emit(EV.PLAYER_JUMP);
            this.cut = false;
        }
        // Variable height: letting go while rising cuts the jump once (also when a buffered jump
        // starts after the key was already released, or for a tap shorter than a frame).
        if (!input.jumpHeld && body.velocity.y < 0 && !this.cut) {
            this.cut = true;
            body.setVelocityY(body.velocity.y * PLAYER_FEEL.jumpCutMult);
        }

        this.updateMeow(input, deltaMs);

        // Claw: a quick swipe, also in the air; Game decides what it hits.
        this.clawCooldown.update(deltaMs);
        this.clawPoseMs = Math.max(0, this.clawPoseMs - deltaMs);
        if (input.clawPressed && this.clawCooldown.trigger()) {
            this.clawPoseMs = CLAW.POSE_MS;
            this.meowPoseMs = 0;
            events.emit(EV.PLAYER_CLAW, { ...this.clawSwipe(), cooldownMs: CLAW.COOLDOWN_MS });
        }

        // Asymmetric gravity: heavier fall, brief hang at the apex. (Off altogether while climbing.)
        body.setGravityY(onGround || this.climbing ? 0 : extraGravity(body.velocity.y, PHYSICS, PLAYER_FEEL));

        if (!this.wasOnGround && onGround && !this.climbing) events.emit(EV.PLAYER_LAND, { impact: this.lastVy });
        this.wasOnGround = onGround || this.climbing;     // climbing down onto the ground is no landing
        this.lastVy = body.velocity.y;
    }

    /**
     * Sit on a sled on this ground (the sled ride; also after a respawn): it stands where the cat's feet are, at rest. Arcade
     * no longer moves the body: the sled does, each frame.
     */
    board (grid: SlopeGrid, surfaces: readonly SledSurface[] = []): void
    {
        const body = this.body;
        this.climbingOn = null;
        this.standingOn = this.contact = null;
        this.sled = new Sled(grid, SLED, body.center.x, body.bottom, { left: PLAYER.WIDTH / 2, right: this.scene.physics.world.bounds.width - PLAYER.WIDTH / 2 });
        this.sled.surfaces = surfaces;
        this.sled.place(this.sled.x, this.sled.y);      // again, to know the surface it starts on
        body.setAllowGravity(false);
        body.setGravityY(0);
        body.setAcceleration(0, 0);
        body.setDrag(0, 0);
        body.stop();
        this.facing = 1;
        const L = SLED.LOOK;
        this.sledArt ??= this.scene.add.image(0, 0, sledArtKey(SLED_ART.SLED)).setOrigin(0.5, 1).setDepth(DEPTH.PLAYER + L.DEPTH_ABOVE_CAT);
        this.sledArt.setVisible(true);
        this.placeOnSled();
        events.emit(EV.SLED_BOARD, { x: this.sled.x, y: this.sled.y });
    }

    /** Off the sled, on its paws again (gravity back on). */
    dismount (): void
    {
        if (!this.sled) return;
        this.sled = null;
        this.sledArt?.setVisible(false);
        this.sprite.setRotation(0);
        this.body.setAllowGravity(true);
    }

    /** One frame on the sled: ← brakes, → pushes (not while the arrows wait to be let go after a respawn); meow only. */
    private ride (input: InputSnapshot, dir: number, deltaMs: number): void
    {
        const happened = this.sled!.update(deltaMs / 1000, { brake: dir < 0, push: dir > 0, jump: input.jumpPressed, duck: input.down });
        this.sledBraking = dir < 0 && this.sled!.onGround && this.sled!.speed > 0;
        happened.forEach(e => this.emitSled(e));
        this.placeOnSled();
        this.updateMeow(input, deltaMs);
        this.clawPoseMs = 0;
    }

    private emitSled (e: SledEvent): void
    {
        if (e.type === 'takeoff') events.emit(EV.SLED_TAKEOFF, { x: e.x, y: e.y, vx: e.vx, vy: e.vy });
        else if (e.type === 'land') events.emit(EV.SLED_LAND, { x: e.x, y: e.y, impact: e.impact, hard: e.hard });
        else if (e.type === 'brake') events.emit(EV.SLED_BRAKE, { x: e.x, y: e.y });
        else if (e.type === 'jump') events.emit(EV.SLED_JUMP, { x: e.x, y: e.y });
        else if (e.type === 'surface') events.emit(EV.SLED_SURFACE, { x: e.x, y: e.y, kind: e.kind });
        else events.emit(EV.SLED_DUCK, { x: e.x, y: e.y });
    }

    /** The body (the hitbox for feathers, checkpoints, the goal) sits on the sled's runners. */
    private placeOnSled (): void
    {
        const sled = this.sled!;
        this.body.reset(sled.x, sled.y - PLAYER.HEIGHT / 2);
    }

    /** Meow: allowed on the ground and in the air; the open-mouth frame shows briefly. */
    private updateMeow (input: InputSnapshot, deltaMs: number): void
    {
        this.meowCooldown.update(deltaMs);
        this.meowPoseMs = Math.max(0, this.meowPoseMs - deltaMs);
        if (input.meowPressed && this.meowCooldown.trigger()) {
            this.meowPoseMs = MEOW.POSE_MS;
            events.emit(EV.PLAYER_MEOW, { ...this.meowWave(), cooldownMs: MEOW.COOLDOWN_MS });
        }
    }

    private get box (): Box
    {
        const b = this.body;
        return { left: b.x, right: b.right, top: b.y, bottom: b.bottom };
    }

    /** Take hold: centred on the vine/trunk, gravity off, momentum gone. */
    private grab (zone: ClimbZone): void
    {
        this.climbingOn = zone;
        this.climbedPx = 0;
        const body = this.body;
        body.setAllowGravity(false);
        body.setGravityY(0);
        body.reset(zoneCentreX(zone), body.center.y);       // stops it, too
        this.standingOn = this.contact = null;
        this.cut = true;
        this.meowPoseMs = this.clawPoseMs = 0;
        events.emit(EV.PLAYER_GRAB, { x: body.center.x, y: body.y, kind: zone.kind });
    }

    /** One frame on a vine or trunk: climb up/down, jump off, pull up at the top, let go at the bottom. */
    private climb (input: InputSnapshot, dir: number, deltaMs: number): void
    {
        const zone = this.climbingOn!;
        const body = this.body;
        if (dir !== 0) this.facing = dir > 0 ? 1 : -1;

        if (input.jumpButtonPressed) {
            if (input.down && dir === 0) {
                this.letGo('drop');                          // down + jump: just let go
                return;
            }
            // No side held: off the way the cat faces (2026-12-12 playtest: a jump pressed a moment before the arrow
            // let the cat drop instead of jumping).
            const side = dir !== 0 ? dir : this.facing;
            this.letGo('jump');
            body.setVelocity(side * CLIMB.KICK_SPEED, launchVelocity(CLIMB.JUMP_TILES * TILE, PHYSICS.gravity));
            this.cut = false;                                // variable height, like any jump
            events.emit(EV.PLAYER_JUMP, { fromClimb: true });
            return;
        }
        const box = this.box;
        if (input.up && !input.down && atTop(zone, box)) {
            this.letGo('top');
            body.setVelocityY(launchVelocity(CLIMB.TOP_HOP_TILES * TILE, PHYSICS.gravity));
            return;
        }
        if (input.down && !input.up && body.blocked.down) {
            this.letGo('ground');
            return;
        }
        // Below the end of a vine (grabbed at the very tip, or climbed down off it) the cat drops, unless it climbs up.
        if (!input.up && pastBottom(zone, box)) {
            this.letGo('end');
            return;
        }

        let vy = climbVelocity(input.up, input.down, CLIMB.SPEED);
        if (vy < 0 && box.top + vy * deltaMs / 1000 < zone.y) vy = (zone.y - box.top) * 1000 / deltaMs;    // stop at the top
        body.setVelocity(0, vy);
        this.climbedPx += Math.abs(vy) * deltaMs / 1000;
        if (this.climbedPx >= CLIMB.STEP_PX) {
            this.climbedPx -= CLIMB.STEP_PX;
            events.emit(EV.PLAYER_CLIMB_STEP, { x: body.center.x, y: body.y, kind: zone.kind });
        }
    }

    /** A gust tears the cat off its vine (2026-12-18): it lets go and is flung along the wind (`dir`), falling. */
    blowOff (dir: 1 | -1): void
    {
        if (!this.climbingOn || this.dying) return;
        this.letGo('wind');
        this.body.setVelocity(dir * WIND.VINE.KICK_SPEED, 0);
        this.facing = dir > 0 ? -1 : 1;                     // looking back into the wind it lost
    }

    /** Stop climbing (gravity back on); `how` says why, for effects and tests. */
    private letGo (how: 'jump' | 'top' | 'drop' | 'ground' | 'end' | 'wind'): void
    {
        const zone = this.climbingOn;
        if (!zone) return;
        this.climbingOn = null;
        this.regrabMs = CLIMB.REGRAB_MS;
        this.body.setAllowGravity(true);
        events.emit(EV.PLAYER_LET_GO, { x: this.body.center.x, y: this.body.y, kind: zone.kind, how });
    }

    /** What the meow reaches, from the cat's head forward. */
    private meowWave (): MeowWave
    {
        const c = this.body.center;
        return {
            x: c.x + this.facing * MEOW.HEAD_OFFSET.x,
            y: c.y + MEOW.HEAD_OFFSET.y,
            dir: this.facing,
            range: MEOW.RANGE_TILES * TILE,
            halfHeight: MEOW.HALF_HEIGHT_TILES * TILE,
            behind: MEOW.BEHIND_PX
        };
    }

    /** What the claw reaches: from the hitbox centre to a little past its front edge (further for a big cat). */
    private clawSwipe (): ClawSwipe
    {
        const c = this.body.center;
        return {
            x: c.x, y: c.y, dir: this.facing,
            reach: this.body.halfWidth + CLAW.REACH_PX + (this.big ? CLAW.BIG_EXTRA_REACH_PX : 0),
            behind: CLAW.BEHIND_PX,
            halfHeight: CLAW.HALF_HEIGHT_PX
        };
    }

    /** Current animation key; exposed to the test API. */
    get anim (): string
    {
        return this.sprite.anims.currentAnim?.key ?? '';
    }

    private syncSprite (): void
    {
        if (this.dying) {
            this.sprite.play(ANIM.CAT_HURT, true);     // Effects moves it (the hop and the fall)
            return;
        }
        if (this.sled) {
            // The sled tilts with the slope; the cat sits on it, tilted along (both turn about the runners' middle); after a
            // bump it wobbles.
            const sled = this.sled, L = SLED.LOOK;
            const t = sled.tilt + (sled.stumbleMs > 0 ? Math.sin(sled.stumbleMs / 1000 * L.WOBBLE_HZ * 2 * Math.PI) * L.WOBBLE_DEG * Math.PI / 180 * sled.stumbleMs / SLED.STUMBLE_MS : 0);
            this.sledArt!.setPosition(sled.x, sled.y).setRotation(t);
            this.sprite.setPosition(sled.x + Math.sin(t) * L.SEAT_PX, sled.y - Math.cos(t) * L.SEAT_PX).setRotation(t).setFlipX(false);
            if (this.pose) {
                if (this.shownPose !== this.pose) this.sprite.play(this.pose);
                this.shownPose = this.pose;
                return;
            }
            this.shownPose = null;
            this.sprite.play(sled.ducking ? ANIM.CAT_SLED_DUCK : this.meowPoseMs > 0 ? ANIM.CAT_SLED_MEOW : !sled.onGround ? ANIM.CAT_SLED_AIR
                : this.sledBraking ? ANIM.CAT_SLED_BRAKE : ANIM.CAT_SLED, true);
            return;
        }
        const body = this.body;
        const platform = this.standingOn;
        if (this.climbing) {
            this.sprite.setPosition(body.center.x, body.bottom + CLIMB.SPRITE_OFFSET_Y);
            this.sprite.setFlipX(this.facing < 0);
            this.sprite.play(body.velocity.y !== 0 ? ANIM.CAT_CLIMB : ANIM.CAT_CLING, true);
            return;
        }
        if (platform) {
            // Snap to the platform's drawn pixel grid, so cat and platform move as one (no 1 px shimmer).
            // body.x, not body.center: a platform carry moves x during the collider, center catches up a step later.
            this.sprite.setPosition(platform.drawX + Math.round(body.x + body.halfWidth - platform.body.x), platform.drawY);
        } else {
            this.sprite.setPosition(body.center.x, body.bottom);
        }
        this.sprite.setFlipX(this.facing < 0);
        if (this.slideAngle !== null) this.sprite.setAngle(this.slideAngle);

        if (this.pose) {
            // Started once: a pose that plays once (stretching) must not start over every frame.
            if (this.shownPose !== this.pose) this.sprite.play(this.pose);
            this.shownPose = this.pose;
            return;
        }
        this.shownPose = null;
        let anim: string;
        if (this.clawPoseMs > 0) anim = ANIM.CAT_CLAW;
        else if (this.meowPoseMs > 0) anim = ANIM.CAT_MEOW;
        else if (!this.onGround) anim = body.velocity.y < 0 ? ANIM.CAT_JUMP : ANIM.CAT_FALL;
        else anim = Math.abs(body.velocity.x) > RUN_ANIM_THRESHOLD ? ANIM.CAT_RUN : ANIM.CAT_IDLE;
        this.sprite.play(anim, true);
    }

    /**
     * A scene slides the cat down a rock: its feet at (x, y) on the surface, the sprite tilted to the slope. Gravity is off
     * and it does not move by itself; the scene puts it a little further each frame.
     */
    slideTo (feetX: number, feetY: number, angleDeg: number): void
    {
        this.slideAngle = angleDeg;
        this.standingOn = this.contact = null;
        this.body.setAllowGravity(false);
        this.body.setGravityY(0);
        this.body.setAcceleration(0, 0);
        this.body.reset(feetX, feetY - PLAYER.HEIGHT / 2);
    }

    /** Off the slide's lip (or the scene skipped): gravity back, flying on at this speed; the sprite straight again. */
    endSlide (vx: number, vy: number): void
    {
        if (this.slideAngle === null) return;
        this.slideAngle = null;
        this.sprite.setAngle(0);
        this.body.setAllowGravity(true);
        this.body.setVelocity(vx, vy);
    }

    teleport (x: number, y: number): void
    {
        this.standingOn = null;
        this.climbingOn = null;
        this.regrabMs = 0;
        if (this.sled) {
            // On the sled it goes along, at rest (falling if the spot is above the ground).
            this.sled.place(x, y + PLAYER.HEIGHT / 2);
            this.placeOnSled();
            return;
        }
        this.body.setAllowGravity(true);
        this.body.reset(x, y);
    }

    /**
     * Place the player standing at a feet position, with no momentum carried over, briefly invulnerable and
     * ignoring the arrows until they are let go.
     */
    respawn (feetX: number, feetY: number): void
    {
        this.dying = false;
        this.body.enable = true;
        this.invulnerableMs = DEATH.INVULNERABLE_MS;
        this.big = false;                               // a new life starts small
        this.awaitingRelease = true;
        this.climbingOn = null;
        this.regrabMs = 0;
        this.body.setAllowGravity(true);
        this.body.reset(feetX, feetY - PLAYER.HEIGHT / 2);
        this.standingOn = null;
        this.body.setAcceleration(0, 0);
        this.wasOnGround = true;    // no landing event for the respawn itself
        this.jump.reset();
        this.body.setGravityY(0);
        this.lastVy = 0;
    }
}
