import Phaser from 'phaser';
import { DEPTH, MOTHS } from '../config/constants';
import { MothSwarm, type SwarmPhase } from '../core/moths';
import type { Point } from '../core/firefly';

/**
 * A swarm of moths (M14 step 8; Tiled point `moths` = their spot): draws `MothSwarm` (src/core/moths.ts) as little pale
 * moths flapping (tools/night.mjs), under the dark: they show only in a light.
 */
export class Moths
{
    readonly logic: MothSwarm;
    private readonly sprites: Phaser.GameObjects.Image[];
    private ms = 0;

    constructor (scene: Phaser.Scene, x: number, y: number)
    {
        this.logic = new MothSwarm({ x, y }, MOTHS);
        this.sprites = Array.from({ length: MOTHS.COUNT }, () => scene.add.image(x, y, MOTHS.LOOK.key, 0).setDepth(DEPTH.PLAYER + 1));
    }

    get phase (): SwarmPhase
    {
        return this.logic.phase;
    }

    /** Advances it and redraws; returns what `MothSwarm.update` returns. */
    update (deltaMs: number, firefly: Point | null): 'swarm' | 'home' | null
    {
        this.ms += deltaMs;
        const event = this.logic.update(deltaMs, firefly);
        const moths = this.logic.moths();
        this.sprites.forEach((s, i) => {
            const m = moths[i];
            s.setVisible(m !== undefined);
            if (m) s.setPosition(Math.round(m.x), Math.round(m.y)).setAlpha(m.alpha).setFrame(Math.floor(this.ms / MOTHS.LOOK.FLAP_MS + i) % 2);
        });
        return event;
    }
}
