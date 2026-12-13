/**
 * The ground of the sled ride as a surface (M16 step 2, ADR 0022). Arcade Physics knows only square tiles, so every slope
 * tile has a profile: the depth of the surface below the tile's top at its left and its right edge (0 = the top,
 * the tile's size = its bottom), linear between. A plain ground tile is flat at its top. From those, the surface under
 * any x is a line that runs on across tile edges (the generator lays slopes out so it does). Pure: the grid is a
 * function (Game reads the tilemap's ground layer; tiles a secret room made passable count as air).
 */

/** [left, right]: the surface's depth in px below the tile's top at its left and right edge. */
export type SlopeProfile = readonly [number, number];

/** A plain ground tile: flat at its top. */
export const FLAT: SlopeProfile = [0, 0];

export interface SlopeGrid
{
    /** The tile size in px. */
    tile: number;
    cols: number;
    rows: number;
    /** The profile of the ground tile at (col, row), or null where there is none (air, a secret room, outside the map). */
    profileAt (col: number, row: number): SlopeProfile | null;
}

/** The profile of a tile index from the table (gid → profile); any other ground tile is flat. */
export const profileOf = (index: number, table: Readonly<Record<number, SlopeProfile>>): SlopeProfile => table[index] ?? FLAT;

/** The surface's depth inside a tile with this profile, `f` (0..1) of the way across it. */
export const depthIn = ([left, right]: SlopeProfile, f: number): number => left + (right - left) * f;

/**
 * The first surface at or below `fromY` under `x`: the y of the ground's top there, or null over a pit (or outside the
 * map). Rows are searched down from the one `fromY` is in; a tile whose surface is above `fromY` is passed over, so a
 * caller standing on the surface asks from a little above it (a ceiling or ledge higher up is never the answer).
 */
export function surfaceAt (grid: SlopeGrid, x: number, fromY = -Infinity): number | null
{
    const hit = find(grid, x, fromY);
    return hit && hit.y;
}

/**
 * The slope's angle (radians) under `x` on the surface `surfaceAt` finds: 0 flat, positive where the surface falls to
 * the right (downhill for a sled going right), negative where it rises; null over a pit.
 */
export function slopeAt (grid: SlopeGrid, x: number, fromY = -Infinity): number | null
{
    const hit = find(grid, x, fromY);
    return hit && Math.atan2(hit.profile[1] - hit.profile[0], grid.tile);
}

function find (grid: SlopeGrid, x: number, fromY: number): { y: number; profile: SlopeProfile } | null
{
    const T = grid.tile, col = Math.floor(x / T);
    if (col < 0 || col >= grid.cols) return null;
    const f = x / T - col;
    for (let row = Math.max(0, Math.floor(fromY / T)); row < grid.rows; row++) {
        const profile = grid.profileAt(col, row);
        if (!profile) continue;
        const y = row * T + depthIn(profile, f);
        if (y >= fromY) return { y, profile };
    }
    return null;
}

/**
 * Whether the point (x, y) is inside the ground: in a tile with a profile, below its surface there (on the surface is
 * not inside). A sled uses it to tell a wall (the ground in front is above it) from a slope it can ride up.
 */
export function solidAt (grid: SlopeGrid, x: number, y: number): boolean
{
    const T = grid.tile, col = Math.floor(x / T), row = Math.floor(y / T);
    if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) return false;
    const profile = grid.profileAt(col, row);
    return profile !== null && y > row * T + depthIn(profile, x / T - col);
}
