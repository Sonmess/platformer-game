/**
 * Light in the dark of the deep woods (M14, ADR 0020). Pure, so it can be unit-tested and shared by the drawing
 * (src/systems/Darkness.ts bakes the same fall-off into its light texture) and by gameplay that asks whether something
 * is lit (the firefly's light, the enemies' glowing eyes fading where the light reaches them).
 *
 * A light is a circle: full strength out to `inner` × its radius, then easing down to nothing at the radius.
 */

export interface Light
{
    x: number;
    y: number;
    radius: number;
}

/** 0 → 1 with a gentle start and end. */
const smooth = (t: number): number => { const u = Math.min(Math.max(t, 0), 1); return u * u * (3 - 2 * u); };

/** How strong a light of `radius` is at distance `d` from its centre (1 = full, 0 = none). `inner` = share at full strength. */
export function falloff (d: number, radius: number, inner: number): number
{
    if (radius <= 0 || d >= radius) return 0;
    const edge = radius * inner;
    return d <= edge ? 1 : 1 - smooth((d - edge) / (radius - edge));
}

/** How lit the point (x, y) is by the strongest of `lights` (0 = dark, 1 = full light). */
export function lightAt (x: number, y: number, lights: readonly Light[], inner: number): number
{
    let best = 0;
    for (const l of lights) best = Math.max(best, falloff(Math.hypot(x - l.x, y - l.y), l.radius, inner));
    return best;
}

/**
 * The fall-off quantised into `bands` steps (the pixel-art light texture): `level` 0..bands, with a checker dither on
 * the band edge so the steps do not read as rings. `parity` = (x + y) of the pixel.
 */
export function bandedFalloff (d: number, radius: number, inner: number, bands: number, parity: number): number
{
    const f = falloff(d, radius, inner) * bands;
    const low = Math.floor(f), frac = f - low;
    return Math.min(bands, low + (frac > 0.5 && parity % 2 === 0 ? 1 : 0)) / bands;
}

/** A tile grid (true = solid). */
export type Solid = (col: number, row: number) => boolean;

/** One moonlit edge of the terrain, in tiles: along the top of a tile, or down the side of one at the edge of a drop. */
export interface RimEdge
{
    col: number;
    row: number;
    side: 'top' | 'left' | 'right';
}

/**
 * The terrain's edges that catch the moonlight seeping through the canopy, so the ground stays readable in the dark: the
 * top of every solid tile with open air above it, and the upper part of each side facing open air (pit walls, ledge ends).
 */
export function rimEdges (cols: number, rows: number, solid: Solid): RimEdge[]
{
    const edges: RimEdge[] = [];
    const open = (c: number, r: number) => c >= 0 && c < cols && r >= 0 && r < rows && !solid(c, r);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (!solid(c, r)) continue;
        if (r === 0 || open(c, r - 1)) edges.push({ col: c, row: r, side: 'top' });
        if (open(c - 1, r) && (r === 0 || open(c - 1, r - 1) || open(c, r - 1))) edges.push({ col: c, row: r, side: 'left' });
        if (open(c + 1, r) && (r === 0 || open(c + 1, r - 1) || open(c, r - 1))) edges.push({ col: c, row: r, side: 'right' });
    }
    return edges;
}
