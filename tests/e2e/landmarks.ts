import { readFileSync } from 'node:fs';
import { LEVELS, TILE, type PlatformLevelDef } from '../../src/config/constants';

// Positions of level objects read straight from src/levels/<map>.json, so specs follow a level when it changes.
// Arrays are in level order, which is also the order of the matching arrays in getState().

interface TiledObject { type: string; name?: string; x: number; y: number; width: number; height: number; polyline?: { x: number; y: number }[] }

const box = (o: TiledObject) => ({ x: o.x, y: o.y, width: o.width, height: o.height, col: o.x / TILE, row: o.y / TILE });

/** Landmarks of level `n` (1-based). */
export function landmarks (n = 1)
{
    const level = JSON.parse(readFileSync(`src/levels/${(LEVELS[n - 1] as PlatformLevelDef).map}.json`, 'utf8')) as {
        width: number; height: number;
        layers: { name: string; objects?: TiledObject[] }[];
    };
    const objects = level.layers.find(l => l.name === 'objects')!.objects!;
    const ofType = (type: string) => objects.filter(o => o.type === type);
    const goal = ofType('goal')[0];
    const hedgehogs = ofType('hedgehog').map(box);
    const crows = ofType('crow').map(o => ({ ...box(o), vertical: o.height > o.width }));
    return {
        /** A point inside the goal zone (the cave mouth). */
        GOAL: { x: goal.x + goal.width / 2, y: goal.y + goal.height - TILE },
        LEVEL: { width: level.width * TILE, height: level.height * TILE, cols: level.width },
        /** Crows; `vertical` = flies up and down (taller than wide). */
        CROWS: crows,
        /** Moving platforms; `vertical` = moves up and down. */
        PLATFORMS: ofType('platform').map(o => ({ ...box(o), vertical: o.height > o.width })),
        CRUMBLES: ofType('crumble').map(box),
        HEDGEHOGS: hedgehogs,
        SNAKES: ofType('snake').map(box),
        CHECKPOINTS: ofType('checkpoint').map(box),
        FEATHERS: ofType('feather').map(box),
        /** Climbable tree trunks (bottom edge on the ground) and hanging vines, each in level order. */
        TRUNKS: ofType('trunk').map(box),
        VINES: ofType('vine').map(box),
        /** Secret rooms (fake rock) and the treasures (golden fish), in level order. */
        SECRETS: ofType('secret').map(box),
        TREASURES: ofType('treasure').map(o => ({ x: o.x, y: o.y })),
        /** Stalactites: where each hangs (top centre). */
        STALACTITES: ofType('stalactite').map(o => ({ x: o.x, y: o.y })),
        /** Bats: where each hangs (its feet, under the branch). */
        BATS: ofType('bat').map(o => ({ x: o.x, y: o.y })),
        /** Index of the i-th snake in getState().enemies (hedgehogs, then crows, then snakes, then bats). */
        snakeIndex: (i = 0) => hedgehogs.length + crows.length + i,
        /** Index of the i-th bat in getState().enemies (after the snakes). */
        batIndex: (i = 0) => hedgehogs.length + crows.length + ofType('snake').length + i,
        /** Yarn balls (where each floats), in level order. */
        YARNS: ofType('yarn').map(o => ({ x: o.x, y: o.y })),
        /** Boulders closing hidden rooms, in level order. */
        BOULDERS: ofType('boulder').map(box),
        /** The owl boss's arena (one screen wide) and where the owl waits; null in levels without one. */
        ARENA: ofType('arena').map(box)[0] ?? null,
        OWL_BOSS: ofType('owlBoss').map(o => ({ x: o.x, y: o.y }))[0] ?? null,
        // The night in the deep woods (M14).
        /** Glowing mushrooms (their foot), spiders (the thread's anchor), toads and moth swarms (their spot), in level order. */
        GLOWS: ofType('glow').map(o => ({ x: o.x, y: o.y, col: Math.floor(o.x / TILE) })),
        SPIDERS: ofType('spider').map(o => ({ x: o.x, y: o.y, col: o.x / TILE, row: o.y / TILE })),
        TOADS: ofType('toad').map(o => ({ x: o.x, y: o.y, col: Math.floor(o.x / TILE) })),
        MOTHS: ofType('moths').map(o => ({ x: o.x, y: o.y })),
        /** Firefly scouting paths: where each starts and its points in world px. */
        FIREFLY_PATHS: ofType('firefly-path').map(o => ({ x: o.x, y: o.y, points: (o.polyline ?? []).map(p => ({ x: o.x + p.x, y: o.y + p.y })) })),
        /** Hollow trees (their foot), the web, the scene zones (`script`), cue zones and named places. */
        HOLLOWS: ofType('hollow').map(o => ({ x: o.x, y: o.y })),
        WEB: ofType('web').map(box)[0] ?? null,
        SCENES: ofType('scene').map(o => ({ ...box(o), script: o.name ?? '' })),
        /** Zones firing a night cue (`cue` = which) as the cat walks through. */
        CUES: ofType('cue').map(o => ({ ...box(o), cue: o.name ?? '' })),
        PLACES: Object.fromEntries(ofType('place').map(o => [o.name ?? '', { x: o.x, y: o.y }])) as Record<string, { x: number; y: number }>,
        SPAWN: ofType('spawn').map(o => ({ x: o.x, y: o.y }))[0] ?? null
    };
}

// Level 1, under the names the specs have always used.
export const { GOAL, LEVEL, CROWS, PLATFORMS, CRUMBLES, HEDGEHOGS, SNAKES, TRUNKS, VINES, snakeIndex } = landmarks(1);
