import Phaser from 'phaser';
import { CAMERA, SLED } from '../config/constants';
import { approach } from '../core/math';
import { verticalLead } from '../core/tall';
import { sledLead } from '../core/sled';
import type { Player } from '../entities/Player';

/**
 * Follows the player with a deadzone, level bounds and a smoothed look-ahead; can lock onto an arena (the boss fight). In a
 * tall level (M15) it also leads vertically: more above the cat while it climbs, more below while it falls (CAMERA.TALL).
 * On a sled (M16) it leads by the sled's speed instead, ahead and down (SLED.CAMERA), so what comes is seen in time.
 */
export class CameraRig
{
    /** Locked onto an arena (the view stays on it while the cat moves inside). */
    locked = false;

    constructor (private readonly camera: Phaser.Cameras.Scene2D.Camera, private readonly player: Player, private readonly bounds: { width: number; height: number }, private readonly tall = false)
    {
        camera.setBounds(0, 0, bounds.width, bounds.height);
        camera.startFollow(player, true, CAMERA.lerpX, CAMERA.lerpY);
        camera.setDeadzone(CAMERA.deadzoneW, CAMERA.deadzoneH);
        camera.setFollowOffset(-player.facing * CAMERA.lookAhead, this.leadY());
    }

    /** How far above the cat the view wants to centre (0 unless the level is tall). */
    private leadY (): number
    {
        const sled = this.player.sled;
        if (sled) return sledLead(sled.vx, sled.vy, SLED.CAMERA).y;
        if (!this.tall) return 0;
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        return verticalLead({ climbing: this.player.climbing, onGround: this.player.onGround, vy: body.velocity.y }, CAMERA.TALL);
    }

    /** Stay where it is (the death animation plays in place; the cat may be falling off the screen). */
    hold (): void
    {
        this.camera.stopFollow();
    }

    /** Follow the player again, straight from its position (after a respawn). */
    resume (): void
    {
        const offset = this.camera.followOffset.clone();
        this.camera.startFollow(this.player, true, CAMERA.lerpX, CAMERA.lerpY, offset.x, offset.y);
        this.snap();
    }

    /** Jump straight to the player (after a respawn) instead of sliding across the level. */
    snap (): void
    {
        const offset = this.camera.followOffset;
        offset.x = this.leadX();
        offset.y = this.leadY();
        this.camera.centerOn(this.player.x - offset.x, this.player.y - offset.y);
    }

    /** Glide onto `area` (as wide as the view) over `ms`, then keep the view on it until `unlock()`. */
    lock (area: { x: number; y: number; width: number; height: number }, ms: number): void
    {
        this.locked = true;
        this.camera.stopFollow();
        this.camera.pan(area.x + area.width / 2, this.camera.midPoint.y, ms, 'Sine.easeInOut', true, (_cam: Phaser.Cameras.Scene2D.Camera, progress: number) => {
            if (progress < 1 || !this.locked) return;
            this.camera.setBounds(area.x, 0, area.width, this.bounds.height);
            this.resume();
        });
    }

    /** A little scene: the view glides to `x` (the level's bounds still hold) over `ms` and stays there until `release()`. */
    look (x: number, ms: number): void
    {
        this.camera.stopFollow();
        this.camera.pan(x, this.camera.midPoint.y, ms, 'Sine.easeInOut', true);
    }

    /** Back to following the cat, gliding there (no jump). */
    release (): void
    {
        this.camera.panEffect.reset();
        this.camera.startFollow(this.player, true, CAMERA.lerpX, CAMERA.lerpY, this.camera.followOffset.x, this.camera.followOffset.y);
    }

    /** The whole level again, following the cat. */
    unlock (): void
    {
        if (!this.locked) return;
        this.locked = false;
        this.camera.panEffect.reset();
        this.camera.setBounds(0, 0, this.bounds.width, this.bounds.height);
        this.camera.startFollow(this.player, true, CAMERA.lerpX, CAMERA.lerpY, this.camera.followOffset.x, this.camera.followOffset.y);
    }

    update (deltaMs: number): void
    {
        const offset = this.camera.followOffset;
        const sled = this.player.sled !== null;
        offset.x = approach(offset.x, this.leadX(), sled ? SLED.CAMERA.RATE : CAMERA.lookAheadRate, deltaMs);
        if (this.tall || sled) offset.y = approach(offset.y, this.leadY(), sled ? SLED.CAMERA.RATE : CAMERA.TALL.RATE, deltaMs);
    }

    /** The follow offset sideways: Phaser subtracts it from the target, so leading right needs a negative offset. */
    private leadX (): number
    {
        const sled = this.player.sled;
        return sled ? -sledLead(sled.vx, sled.vy, SLED.CAMERA).x : -this.player.facing * CAMERA.lookAhead;
    }
}
