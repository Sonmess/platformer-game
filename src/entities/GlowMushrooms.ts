import Phaser from 'phaser';
import { GLOW } from '../config/constants';
import { Glow, glowPulse } from '../core/glow';
import type { Light } from '../core/light';

type Cluster = typeof GLOW.LOOK.SMALL | typeof GLOW.LOOK.BIG;

/**
 * A cluster of mushrooms standing on (x, y) (tools/night.mjs): the dull one, and the lit one over it (alpha 0 until it
 * kindles). Returns the lit one.
 */
export function addCluster (scene: Phaser.Scene, x: number, y: number, cluster: Cluster): Phaser.GameObjects.Image
{
    scene.add.image(Math.round(x), y, cluster.key, GLOW.LOOK.DARK).setOrigin(0.5, 1);
    return scene.add.image(Math.round(x), y, cluster.key, GLOW.LOOK.LIT).setOrigin(0.5, 1).setAlpha(0);
}

/**
 * A cluster of glowing mushrooms (Tiled point `glow`, M14 step 5): `Glow` (src/core/glow.ts) over two drawings, dull and
 * lit, the lit one fading in as it kindles. Once lit it is a light in the dark.
 */
export class GlowMushrooms
{
    readonly logic = new Glow(GLOW.KINDLE_MS);
    private readonly lit: Phaser.GameObjects.Image;
    private ms = 0;

    constructor (scene: Phaser.Scene, readonly x: number, readonly y: number)
    {
        this.lit = addCluster(scene, x, y, GLOW.LOOK.SMALL);
    }

    update (deltaMs: number): void
    {
        this.ms += deltaMs;
        this.logic.update(deltaMs);
        this.lit.setAlpha(this.logic.strength);
    }

    /** Its light, or null while dark. */
    get light (): Light | null
    {
        const s = this.logic.strength;
        if (s <= 0) return null;
        const L = GLOW.LIGHT;
        return { x: this.x, y: this.y + L.OFFSET_Y, radius: L.RADIUS_PX * s * glowPulse(this.ms, this.x, L.PULSE, L.PULSE_PERIOD_MS) };
    }
}
