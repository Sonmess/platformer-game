import Phaser from 'phaser';
import { DEPTH, FIREFLY, SWARM } from '../config/constants';
import { EV, events } from '../core/events';
import { Swarm } from '../core/swarm';
import type { Light } from '../core/light';

/**
 * The firefly's swarm at the night's end (M14 step 11; Tiled point `swarm`): draws `Swarm` (src/core/swarm.ts) — many
 * fireflies like the cat's own (the same sprite and glow), blinking in a cloud over the lake — and gives a few big lights
 * while the night is still dark.
 */
export class SwarmEntity
{
    readonly logic: Swarm;
    private readonly gfx: Phaser.GameObjects.Graphics;
    private readonly sprites: Phaser.GameObjects.Sprite[];
    private ms = 0;

    constructor (scene: Phaser.Scene, x: number, y: number)
    {
        this.logic = new Swarm({ x, y }, SWARM);
        this.gfx = scene.add.graphics().setDepth(DEPTH.NIGHT_GLOW);
        this.sprites = Array.from({ length: SWARM.COUNT }, (_, i) => scene.add.sprite(x, y, FIREFLY.LOOK.SPRITE.key, 0)
            .setDepth(DEPTH.NIGHT_GLOW).setVisible(false).setFlipX(i % 3 === 0));
    }

    /** The scene's cue: they come (`now` = a skipped scene: there already, the night lifted). */
    arrive (now = false): void
    {
        if (this.logic.arrive(now)) events.emit(EV.SWARM_ARRIVE, { ...this.logic.centre });
    }

    /** Their lights in the dark: a few big ones spread over the cloud, as bright as they have gathered. */
    get lights (): Light[]
    {
        const k = this.logic.gathered;
        if (k <= 0) return [];
        const c = this.logic.centre, S = SWARM.SPREAD;
        return Array.from({ length: SWARM.LIGHTS }, (_, i) => {
            const a = (i / SWARM.LIGHTS) * Math.PI * 2;
            return { x: c.x + Math.cos(a) * S.X_PX * 0.5, y: c.y + Math.sin(a) * S.Y_PX * 0.5, radius: SWARM.LIGHT_RADIUS_PX * k };
        });
    }

    update (deltaMs: number): void
    {
        this.ms += deltaMs;
        this.logic.update(deltaMs);
        const dots = this.logic.dots(), G = FIREFLY.LOOK.GLOW;
        this.gfx.clear();
        dots.forEach((d, i) => {
            const x = Math.round(d.x), y = Math.round(d.y);
            this.gfx.fillStyle(G.COLOR, G.ALPHA * d.glow).fillCircle(x, y, G.RADIUS)
                .fillStyle(G.COLOR, G.CORE_ALPHA * d.glow).fillCircle(x, y, Math.ceil(G.RADIUS / 2));
            this.sprites[i].setVisible(true).setPosition(x, y).setFrame(Math.floor(this.ms / FIREFLY.LOOK.SPRITE.FLAP_MS + i) % 2);
        });
    }
}
