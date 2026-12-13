import Phaser from 'phaser';
import { CAVE_SIGNS, DEPTH, HILL, SLED_ART, sledArtKey } from '../config/constants';

/** The texture key of a prop: the hill's / the spruce (`node tools/hill.mjs`), the cave's bear signs (`node tools/exit.mjs`). */
export const propKey = (name: string): string => HILL.KEY_PREFIX + name;

/**
 * A Tiled point `prop` (M15 step 8): an image standing with its feet on the point, behind the cat (with the vines and
 * trunks) or, with the bool property `front`, in front of it. Unknown names draw nothing.
 */
export function placeProp (scene: Phaser.Scene, o: Phaser.Types.Tilemaps.TiledObject): Phaser.GameObjects.Image | null
{
    const sled = SLED_ART.PROPS.includes(o.name);     // the sled ride's signpost and leaves (M16 step 10)
    if (!sled && !HILL.PROPS.includes(o.name) && !CAVE_SIGNS.PROPS.includes(o.name)) return null;     // the cave's bear signs too (2026-12-11)
    const front = ((o.properties ?? []) as { name: string; value: unknown }[]).some(p => p.name === HILL.FRONT_PROPERTY && p.value === true);
    return scene.add.image(o.x!, o.y!, sled ? sledArtKey(o.name) : propKey(o.name)).setOrigin(0.5, 1).setDepth(front ? DEPTH.FOREGROUND : DEPTH.CLIMBABLES);
}

/**
 * A spruce over a Tiled `cover` (M15 step 5: the owl cannot attack through it): its lowest branches cover the zone, the
 * tree's feet at the zone's bottom centre. In front of the cat, it turns see-through while the cat is inside.
 */
export class Cover
{
    readonly image: Phaser.GameObjects.Image;
    private alpha = 1;

    constructor (scene: Phaser.Scene, readonly rect: Phaser.Geom.Rectangle)
    {
        this.image = scene.add.image(rect.centerX, rect.bottom + HILL.COVER.DROP_PX, propKey(HILL.COVER.ART))
            .setOrigin(0.5, 1).setDepth(DEPTH.FOREGROUND);
    }

    /** Eases toward see-through while `inside` (the cat's centre in the zone), back to solid after. */
    update (delta: number, inside: boolean): void
    {
        const target = inside ? HILL.COVER.INSIDE_ALPHA : 1;
        const k = 1 - Math.pow(1 - HILL.COVER.FADE_RATE, delta / (1000 / 60));
        this.alpha += (target - this.alpha) * k;
        if (Math.abs(target - this.alpha) < 0.01) this.alpha = target;
        this.image.setAlpha(this.alpha);
    }
}
