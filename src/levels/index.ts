import level1 from './level1.json';
import level2 from './level2.json';
import level3 from './level3.json';
import level4 from './level4.json';
import level5 from './level5.json';
import type { RiverRoute } from '../core/river';

/** Tiled maps by cache key (LevelDef.map). Edit the JSON in Tiled or with a script; it is the source of truth. */
export const LEVEL_MAPS: Record<string, object> = { level1, level2, level3, level5 };

/** Boat-ride routes by key (RiverLevelDef.route): plain JSON, things listed by their distance along the river. */
export const RIVER_ROUTES: Record<string, RiverRoute> = { level4: level4 as RiverRoute };
