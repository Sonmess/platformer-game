import Phaser from 'phaser';
import { BOULDER, DEPTH } from '../config/constants';
import { EV, events } from '../core/events';
import type { Box } from '../core/claw';

/**
 * A boulder with a crack closing a hidden room (level 5, a Tiled rectangle of type \`boulder\`): solid until the cat has
 * clawed it BOULDER.HITS times — each hit cracks it more (a new frame, a shake), the last one breaks it into flying
 * chunks and dust and opens the way. Once broken it stays broken until the level restarts (deaths do not mend it).
 */
export class Boulder
{
    readonly zone: Phaser.GameObjects.Zone;
    readonly image: Phaser.GameObjects.Image;
    hits = 0;
    broken = false;

    private readonly colors: readonly number[];

    /** `look` 'cave': level 2's cave-in (BOULDER.CAVE_ART); otherwise the dawn's mossy boulder. */
    constructor (private readonly scene: Phaser.Scene, rect: { x: number; y: number; width: number; height: number }, look?: string)
    {
        const cave = look === 'cave';
        this.colors = cave ? BOULDER.BURST.CAVE_COLORS : BOULDER.BURST.COLORS;
        this.zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0);
        scene.physics.add.existing(this.zone, true);
        this.image = scene.add.image(rect.x + rect.width / 2, rect.y + rect.height, (cave ? BOULDER.CAVE_ART : BOULDER.ART).key, 0).setOrigin(0.5, 1).setDepth(DEPTH.PLATFORMS);
    }

    get box (): Box
    {
        const z = this.zone;
        return { left: z.x, right: z.x + z.width, top: z.y, bottom: z.y + z.height };
    }

    /** A claw hit: one more crack, or broken at the last one. */
    hit (): void
    {
        if (this.broken) return;
        this.hits++;
        const x = this.image.x, y = this.image.y - this.image.height / 2;
        if (this.hits >= BOULDER.HITS) { this.shatter(x, y); return; }
        this.image.setFrame(this.hits);
        this.scene.tweens.add({ targets: this.image, x: x + BOULDER.SHAKE.PX, duration: BOULDER.SHAKE.MS / 4, yoyo: true, repeat: 1 });
        events.emit(EV.BOULDER_HIT, { x, y, hits: this.hits });
    }

    private shatter (x: number, y: number): void
    {
        this.broken = true;
        (this.zone.body as Phaser.Physics.Arcade.StaticBody).enable = false;
        this.image.setVisible(false);
        const B = BOULDER.BURST;
        for (let i = 0; i < B.CHUNKS; i++) {
            const a = (i / B.CHUNKS) * Math.PI * 2, size = 3 + (i % 3);
            const chunk = this.scene.add.rectangle(x, y, size, size, this.colors[i % this.colors.length]).setDepth(DEPTH.EFFECTS);
            this.scene.tweens.add({
                targets: chunk, x: x + Math.cos(a) * B.SPREAD_PX, y: y + Math.sin(a) * B.SPREAD_PX * 0.6 + B.FALL_PX,
                angle: 180, alpha: 0, duration: B.MS, ease: 'Quad.easeOut', onComplete: () => chunk.destroy()
            });
        }
        events.emit(EV.BOULDER_BREAK, { x, y });
    }
}
