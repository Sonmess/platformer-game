import Phaser from 'phaser';
import { RAINBOW_TRAIL } from '../config/constants';
import { Trail, bandOffset, trailAlpha, trailing } from '../core/rainbow';
import type { Player } from '../entities/Player';

/**
 * The rainbow cat's trail (M18, 2026-12-20): while the cat runs or is in the air, a six-band rainbow runs from its back
 * along the way it came, in 8-bit steps, fading out within `RAINBOW_TRAIL.LIFE_MS`. Platform levels only, and only while
 * the rainbow cat is worn (Game creates it then). Drawn after the cat sprite is placed (POST_UPDATE), just behind it.
 */
export class RainbowTrail
{
    private readonly trail = new Trail(RAINBOW_TRAIL.LIFE_MS);
    private readonly gfx: Phaser.GameObjects.Graphics;

    constructor (private readonly scene: Phaser.Scene, private readonly player: Player)
    {
        this.gfx = scene.add.graphics().setDepth(player.sprite.depth - RAINBOW_TRAIL.BEHIND);
        scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.draw, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.draw, this);
            this.gfx.destroy();
        });
    }

    /** How many points the trail has now (the test API). */
    get length (): number
    {
        return this.trail.points.length;
    }

    private draw (): void
    {
        const R = RAINBOW_TRAIL, p = this.player, s = p.sprite, now = this.scene.time.now;
        this.gfx.clear();
        if (p.dying || !s.visible || s.alpha === 0) { this.trail.clear(); return; }
        const scale = Math.abs(s.scaleY);
        const back = { x: s.x - p.facing * R.BACK_DX * scale, y: s.y - R.BODY_DY * scale, t: now };
        const on = trailing(p.body.velocity.x, p.body.blocked.down || p.body.touching.down, R.MIN_SPEED);
        this.trail.step(back, on);
        const pts = on ? this.trail.points : [back, ...this.trail.points];
        const top = -(R.COLORS.length * R.BAND_H) / 2;
        for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i], b = pts[i + 1];
            const alpha = trailAlpha(now - b.t, R.LIFE_MS, R.FADE);
            const x0 = Math.round(Math.min(a.x, b.x)), x1 = Math.max(x0 + 1, Math.round(Math.max(a.x, b.x)));
            // Chunks between the wave's steps: each sits at one height.
            for (let x = x0; x < x1;) {
                const next = Math.min(x1, (Math.floor(x / R.STEP_PX) + 1) * R.STEP_PX);
                const y = Math.round(a.y) + top + bandOffset(x, R.STEP_PX);
                R.COLORS.forEach((c, k) => this.gfx.fillStyle(c, alpha).fillRect(x, y + k * R.BAND_H, next - x, R.BAND_H));
                x = next;
            }
        }
    }
}
