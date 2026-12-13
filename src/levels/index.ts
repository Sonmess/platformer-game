import level1 from './level1.json';
import level2 from './level2.json';
import level3 from './level3.json';
import level4 from './level4.json';
import level5 from './level5.json';
import bear from './bear.json';
import night from './night.json';
import hill from './hill.json';
import sled from './sled.json';
import type { RiverRoute } from '../core/river';
import type { ChaseRoute } from '../core/chase';

/** Tiled maps by cache key (LevelDef.map). Edit the JSON in Tiled or with a script; it is the source of truth. */
export const LEVEL_MAPS: Record<string, object> = { level1, level2, level3, night, hill, sled, level5 };

/** Boat-ride routes by key (RiverLevelDef.route): plain JSON, things listed by their distance along the river. */
export const RIVER_ROUTES: Record<string, RiverRoute> = { level4: level4 as RiverRoute };

/** Runs from the bear by key (ChaseLevelDef.route, M13): plain JSON like the river routes. */
export const CHASE_ROUTES: Record<string, ChaseRoute> = { bear: bear as ChaseRoute };
