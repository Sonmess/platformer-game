// The map of the sled ride down the hill (level 8 `sled`, M16, ADR 0022): `node tools/sled-map.mjs` writes
// src/levels/sled.json (the JSON stays the source of truth for the game and opens in Tiled; this script is how it was
// laid out, so a change of the layout goes here and the script runs again).
// The ground is a line of segments (flat, down, up, a gap), each column one tile wide; a slope uses the slope tiles of
// the `sled` tile style (tools/tiles.mjs, profiles in SLOPE.PROFILES): 1:1 drops a tile per column, 1:2 half, 1:4 a
// quarter. Everything under the surface is ground. A fork's upper path is a second line of segments: snow ledges two
// tiles thick over the lower path.
// The level (step 11; reworked 2026-12-19: three forks, more animals that run along the track, the gauntlet, the last
// jump landing by the leaves), six sections, a checkpoint on a flat between each two:
//  A  the summit (the story, cols 0–7) and the first slopes: a bump (a stumble only), the first rock (jump), a stump and
//     a bump, an even slope (the dip and hump that stalled the sled at cols 80–86 are gone), the first hare; checkpoint 1.
//  B  steep snow: a kicker over a pit, ice under a branch (duck), a branch low over a flat (feathers under it), powder,
//     a log, a second kicker over a pit, a branch; checkpoint 2.
//  C  the fork: a jump off the fork's kicker lands on the upper path (snow ledges, a kicker between them, gold feathers,
//     the snowdrift: ride into it, the golden fish is inside), the lower path (no jump) is safe; they meet again;
//     checkpoint 3.
//  D  melting snow (tile band 1): grass and mud, snow caps from spruces (brake), the yarn ball, a hare, a rock;
//     checkpoint 4. The owl hoots far off.
//  E  the second fork (upper: gold feathers, a spruce to duck under; lower: a hare), then the forest (band 2): wet grass
//     and roots, the creek (jump the gap), needles and a log, a deer; checkpoint 5.
//  F  the third fork (upper: a stump, gold feathers; lower: a deer), the gauntlet (duck, jump a rock, jump a hare, duck),
//     then a steep drop and the last jump over a pit, landing a few tiles before the leaf pile at the foot; the goal.
// Every fork starts right after a checkpoint (a known speed at its kicker).
// The animals (hare, deer) run along the track toward the sled and back: jump them (or meow).
// What costs speed (a snow hit, braking for one, powder, grass, mud) never comes right before a kicker; a checkpoint
// stands near its flat's end, with nothing after it until a slope down (a respawned sled only creeps). Every section is
// ridden by route.spec's bot (`__bot.ride`).
import { readFileSync, writeFileSync } from 'node:fs';

const T = 16;
/** Gids of the slope tiles: [down, up] per steepness, in the order they follow on a slope (as tools/tiles.mjs draws them). */
const SLOPE_GIDS = { 1: { down: [78], up: [85] }, 2: { down: [79, 80], up: [86, 87] }, 4: { down: [81, 82, 83, 84], up: [88, 89, 90, 91] } };

// ── Terrain: a surface (row of the ground's top where flat; a slope tile where sloped) per column ─────────────────────
/** A line of segments: `cols[c]` = { row, gid } | null (a gap): `row` = the row of the top tile, `gid` = a slope tile or 0. */
function line (startCol, startRow, cols = [])
{
    let col = startCol, row = startRow;
    const put = v => { cols[col++] = v; };
    return {
        cols,
        get col () { return col; },
        get row () { return row; },
        /** Where the line is now (the next column, the surface's row there). */
        mark: () => ({ col, row }),
        flat (n) { for (let i = 0; i < n; i++) put({ row, gid: 0 }); },
        /** `tiles` columns down a slope of 1:`steep` (whole runs only, so the surface ends on a tile's top). */
        down (steep, tiles)
        {
            for (let i = 0; i < tiles; i++) {
                const k = i % steep;
                put({ row, gid: SLOPE_GIDS[steep].down[k] });
                if (k === steep - 1) row++;
            }
        },
        up (steep, tiles)
        {
            for (let i = 0; i < tiles; i++) {
                const k = i % steep;
                if (k === 0) row--;
                put({ row, gid: SLOPE_GIDS[steep].up[k] });
            }
        },
        gap (n, drop = 0) { for (let i = 0; i < n; i++) put(null); row += drop; }
    };
}

// The end (2026-12-19): down a steep drop (1:1, LAST_STEEP rows) onto a short flat (LAST_FLAT) whose edge is the pit
// (LAST_GAP columns, the foot LAST_DROP rows lower). No kicker: its upslope threw a jump far past the leaves. Simulated,
// the sled lands 1 tile past the pit (from rest above the drop, no jump) to 11 tiles (the fastest ride, a jump right at
// the edge); a sled at rest by the edge cannot clear it. The leaf pile stands LEAVES_DX tiles past the pit, so the sled
// is always on the ground before it and never rolls long; then the goal.
const LAST_STEEP = 8, LAST_FLAT = 3, LAST_GAP = 5, LAST_DROP = 4, LEAVES_DX = 13, FOOT_TILES = 21;
// What comes after a flight (2026-12-19, the user hit things right after big jumps): every obstacle stands REACT_S
// (0.7 s) or more of riding past the farthest landing before it, worst case in the simulation (a jump at every pit's edge
// or kicker's lip at full speed; scratchpad audit).
const E2_FLAT = 19, E2_LOG = 15, CP2_FLAT = 21;
const G = { STEEP: 4, LEN: 80, DUCK1: 13, ROCK: 25, HARE: 53, DUCK2: 74 };     // the gauntlet: its slope (1:STEEP), columns into it
// Section G's two gauntlets (columns into their 1:4 slopes) and the pit between them.
// The pit: too wide to fly over without a jump (the sled hits its far side), a jump up to 3 columns before the edge clears it.
const H1 = { LEN: 84, DUCK: 13, STUMP: 25, DEER: 53, LOG: 74 };
const H2 = { LEN: 96, ROCK: 24, DUCK: 51, HARE: 70, LOG: 93 };
const PIT = { GAP: 8, DROP: 1 };
const main = line(0, 8);
const { flat, down, up, gap } = main;
const mark = main.mark;
const marks = {};

// A: the summit and the first slopes.
flat(8);                                        // the summit (cols 0–7): the story's opening
down(4, 8); down(2, 8);
marks.a1 = mark(); flat(10);                    // the first bump: a stumble only
down(2, 6);
marks.a2 = mark(); flat(14);                    // the first rock: jump
down(4, 8); down(2, 6);
marks.a3 = mark(); flat(12);                    // a stump (2026-12-19: no bump after it: the slow stumble made the hare hard)
marks.even = mark(); down(2, 6);                // an even slope on (2026-12-19: a dip and a hump here stalled the sled)
marks.a4 = mark(); flat(14);                    // the first hare: jump it
down(4, 8);
marks.cp1 = mark(); flat(14);                   // a rock, then checkpoint 1

// B: steep snow.
down(4, 4); down(2, 8); down(1, 6);             // speed for the kicker (also from a respawn)
flat(2);
marks.k1 = mark(); up(2, 2); gap(6, 3);         // a kicker over a pit
down(4, 8);
marks.b1 = mark(); down(4, 12);                 // ice (no spruce here since 2026-12-19: k1's farthest landing is col 160)
marks.b2 = mark(); flat(8);                     // a branch low over the flat, blue feathers under it
down(2, 4);
marks.b3 = mark(); down(2, 8);
marks.b4 = mark(); flat(14);                    // a log (a fast jump over it still lands on this flat)
down(2, 8); down(1, 4);
flat(3);
marks.k2 = mark(); up(2, 2); gap(6, 3);         // the second kicker over a pit
down(4, 8);
marks.b5 = mark(); down(2, 8);                  // powder (a full jump off k2 flies over all of it)
marks.cp2 = mark(); flat(CP2_FLAT);             // a spruce to duck under, a bump, then checkpoint 2

// A fork (C, and again in D and E): speed down to a kicker; a jump off its lip lands on the upper path, snow ledges
// LEDGE_ROWS tiles thick above the lower path (which keeps at least LEDGE_CLEAR rows under them). The upper path's first
// ledge starts ENTRY_DX columns after the lip, ENTRY_UP rows above it: out of reach of the kicker's own hop, in reach of
// a jump off it (2026-12-19, simulated: 4 / 2 put its face in the way of the hop at ~200–275 px/s, a crash for doing
// nothing; 3 / 3 the hop passes under at any speed, and a jump anywhere on the kicker lands on it, with the sled's ledge
// assist, SLED_FEEL.ledgeAssistPx). Up there: a ledge, a kicker over a gap to a second ledge (a fall = onto the lower path), a long flat
// (`top`: the drift of the first fork) whose end drops back onto the lower path's last slope.
const ENTRY_DX = 3, ENTRY_UP = 3, LEDGE_CLEAR = 3, LEDGE_ROWS = 2;
// Every fork starts from a checkpoint's flat (the same speed at the kicker from a respawn or riding on).
const uppers = [];
function fork ()
{
    const m = {};
    down(4, 4); down(2, 8); down(1, 6);         // from a checkpoint's flat: the same speed from a respawn or riding on
    flat(2);
    m.fork = mark(); up(2, 4);                  // the kicker: a jump off its lip lands on the upper path
    m.lip = mark();
    down(1, 6);                                 // the lower path dives under the upper one …
    m.c1 = mark(); flat(10);                    // … a flat
    down(4, 8);
    m.c2 = mark(); flat(6);
    down(2, 8);
    m.c3 = mark(); down(2, 12);                 // the upper path drops back onto this slope
    const u = line(m.lip.col + ENTRY_DX, m.lip.row - ENTRY_UP);
    m.u1 = u.mark(); u.flat(6);                 // the first ledge
    u.down(2, 6);
    u.flat(2);
    m.uk = u.mark(); u.up(2, 2); u.gap(3, 1);   // a kicker to the second ledge
    m.u2 = u.mark(); u.down(2, 4); u.flat(4);
    m.top = u.mark(); u.flat(7);                // the long flat (the first fork's drift)
    u.flat(3);
    m.uEnd = u.mark();                          // the ledge ends: off onto the lower path's slope
    m.upper = u;
    uppers.push(u);
    return m;
}

// C: the first fork (the drift with the golden fish up there).
const f1 = fork();
marks.cp3 = mark(); flat(14);                   // checkpoint 3

// D: melting snow.
marks.bandD = mark();
down(4, 4); down(2, 10);
marks.d1 = mark(); flat(12);                    // grass: slower; a snow cap over its end
down(2, 8);
marks.d2 = mark(); flat(16);                    // the yarn ball, then the hare
down(2, 8);
marks.d3 = mark(); flat(12);                    // a snow cap over mud
down(2, 8);
marks.d4 = mark(); flat(8);                     // a rock
down(4, 8);
marks.cp4 = mark(); flat(14);                   // checkpoint 4

// E: the second fork (still melting snow), then the forest.
const f2 = fork();
marks.bandE = mark();
down(4, 4); down(2, 10);
marks.e1 = mark(); flat(12);                    // wet grass and roots (bumps)
down(2, 10); down(1, 4);
marks.creek = mark(); flat(4); gap(4, 1);       // the creek: jump it
marks.e2 = mark(); flat(E2_FLAT);               // needles; a log REACT_S past the creek's farthest landing
down(2, 6);
marks.e3 = mark(); flat(15);                    // a deer (REACT_S past a jump over the log)
down(1, 4);
marks.cp5 = mark(); flat(14);                   // checkpoint 5

// F: the third fork, then the gauntlet down a slope (2026-12-19: on a flat the sled slowed down too much): duck, jump a
// rock, jump a hare, duck; then the steep drop to the last jump over the pit, landing on the foot a few tiles before the
// leaf pile.
const f3 = fork();
down(4, 4); down(2, 10);
marks.g1 = mark(); down(G.STEEP, G.LEN);        // the gauntlet: one slope, its obstacles REACT_S apart past each landing
down(2, 6);
marks.cp6 = mark(); flat(14);                   // the yarn ball (a power-up before the hardest part), checkpoint 6

// G (2026-12-19): two more gauntlets of four different obstacles down a 1:4 slope, a pit between them; then the end.
down(4, 4); down(2, 10);
marks.h1 = mark(); down(4, H1.LEN);             // gauntlet 2
down(2, 8);
flat(3);
marks.pit = mark(); gap(PIT.GAP, PIT.DROP);     // a pit: jump at its edge
marks.h2 = mark(); down(4, H2.LEN);             // gauntlet 3
down(2, 8); down(1, LAST_STEEP);                // the steep drop
flat(LAST_FLAT);
marks.last = mark(); gap(LAST_GAP, LAST_DROP);  // the pit: jump at its edge
marks.foot = mark(); flat(FOOT_TILES);          // the landing, the leaf pile, the goal
const W = main.col;
const H = main.row + 12;

// The ground's look (step 8): the tile style's bands (tools/tiles.mjs, each a whole layout BAND_TILES gids on) by column —
// the snowfield, the melting snow lower down, the forest floor at the foot. Under the surface the seam slants (a tile
// DEPTH rows down takes the band of the column DEPTH × SEAM_SLANT on), so the ground changes in layers, not in a wall.
const BAND_TILES = 91, SEAM_SLANT = 1;
const BANDS = [{ from: 0, band: 0 }, { from: marks.bandD.col, band: 1 }, { from: marks.bandE.col, band: 2 }];
const bandAt = (col, depth = 0) => BANDS.filter(b => col + Math.max(0, depth) * SEAM_SLANT >= b.from).at(-1).band * BAND_TILES;

// Tiles: the top tile (slope or autotiled flat top), the ground under it (FILL rows deep: deeper is never in view, and
// empty tiles weigh half as much in the JSON); the ledges one tile thick; the drift on the
// second ledge (DRIFT_ROWS tall: a roof over a hollow the sled fits through, jump included).
const DRIFT_ROWS = 4;
const FILL = 16;
const solid = Array.from({ length: W }, () => new Array(H).fill(false));
const slopeGid = Array.from({ length: W }, () => new Array(H).fill(0));
main.cols.forEach((c, x) => {
    if (!c) return;
    for (let r = c.row; r < Math.min(H, c.row + FILL); r++) solid[x][r] = true;
    slopeGid[x][c.row] = c.gid;
});
for (const upper of uppers) upper.cols.forEach((c, x) => {
    if (!c) return;
    const below = main.cols[x];
    if (below && below.row - c.row < LEDGE_CLEAR + LEDGE_ROWS) throw new Error(`the upper path at col ${x} (row ${c.row}) is too close to the lower (row ${below.row})`);
    for (let r = c.row; r < c.row + LEDGE_ROWS; r++) solid[x][r] = true;
    slopeGid[x][c.row] = c.gid;
});
const drift = f1.top, driftTop = drift.row - DRIFT_ROWS;
for (let x = drift.col; x < drift.col + 7; x++) for (let r = driftTop; r < drift.row; r++) solid[x][r] = true;
// Autotiling (the Tall Forest gid layout of every tile style): tops 37/38/39, the inside 44/45/46, the underside of a
// ledge 51/52/53 (left / middle / right); outside the map sideways counts as the edge column, so the map's edges get no
// rims; the ground's cut-off FILL rows down is never in view and gets none either.
const at = (c, r) => r >= 0 && r < H && solid[Math.min(W - 1, Math.max(0, c))][r];
const isLedge = (c, r) => uppers.some(p => { const u = p.cols[c]; return !!u && r >= u.row && r < u.row + LEDGE_ROWS; });
const data = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!solid[c][r]) { data.push(0); continue; }
    const top = main.cols[c] && !isLedge(c, r) && r >= main.cols[c].row ? main.cols[c].row : r;
    const b = bandAt(c, r - top);
    if (slopeGid[c][r]) { data.push(slopeGid[c][r] + b); continue; }
    const left = at(c - 1, r), right = at(c + 1, r), side = !left ? 0 : !right ? 2 : 1;
    if (!at(c, r - 1)) data.push(b + 37 + side);
    else if (isLedge(c, r) && !at(c, r + 1)) data.push(b + 51 + side);
    else data.push(b + 44 + side);
}

// ── Objects ──────────────────────────────────────────────────────────────────────────────────
const objects = [];
let id = 1;
const props = p => p ? { properties: Object.entries(p).map(([name, value]) => ({ name, type: typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? 'int' : 'string', value })) } : {};
const point = (type, x, y, name = '', p) => objects.push({ id: id++, name, type, point: true, x, y, width: 0, height: 0, rotation: 0, visible: true, ...props(p) });
const rect = (type, x, y, width, height, name = '', p) => objects.push({ id: id++, name, type, x, y, width, height, rotation: 0, visible: true, ...props(p) });
const px = col => col * T;                  // a column's left edge
const floorY = r => r * T;
const surfaceRow = col => main.cols[col].row; // a flat column's surface row
/** The slope profiles (tools/tiles.mjs writes them with the tiles), for the exact surface under any x. */
const PROFILES = JSON.parse(readFileSync(new URL('../public/assets/own/tiles/sled.json', import.meta.url), 'utf8')).slopes;
/** The ground's y under x (px) on a line (the main path unless given), as src/core/slope.ts finds it. */
const surfaceY = (x, path = main) => {
    const c = path.cols[Math.floor(x / T)], f = x / T - Math.floor(x / T);
    const [l, r] = c.gid ? PROFILES[c.gid] : [0, 0];
    return c.row * T + l + (r - l) * f;
};
/** A thing standing on the ground at column `col` (its left edge), `w` × `h` px: its bottom on the lowest point under it
 *  that is still ground (a slope: the higher end, so it does not float). */
const thing = (type, col, w, h, path = main) => {
    const x = col * T, bottom = Math.max(surfaceY(x, path), surfaceY(x + w - 0.01, path));
    rect(type, x, bottom - h, w, h, type);
};
/** A branch at head height over column `col`: its bottom BRANCH_GAP px over the highest ground under it (a ducking cat,
 *  SLED.BOX.DUCK_HEIGHT 7, passes; a sitting one, 14, does not). */
const BRANCH_GAP = 10;
const branch = (col, w = 12, path = main) => {
    const x = col * T, top = Math.min(surfaceY(x, path), surfaceY(x + w - 0.01, path));
    rect('branch', x, top - 3 * T, w, 3 * T - BRANCH_GAP, 'branch');
};
/** A feather `up` tiles over the ground at column `col` (a fraction = across the column; `path`: the upper one). */
const feather = (col, up, value = 1, path = main) => point('feather', col * T, Math.round(surfaceY(col * T, path) - up * T), 'feather', { value });
/** Feathers along an arc over a jump, between the ground at column `from` and at `to` (a gap may lie between), `top`
 *  tiles over the line between them in the middle, `n` of them spread inside (not at the ends). */
const arc = (from, to, top, value, n, path = main) => {
    const y0 = surfaceY(px(from) + T / 2, path), y1 = surfaceY(px(to) + T / 2, path);
    for (let i = 0; i < n; i++) {
        const f = (i + 1) / (n + 1), col = from + 0.5 + (to - from) * f;
        point('feather', Math.round(col * T), Math.round(y0 + (y1 - y0) * f - (0.6 + top * 4 * f * (1 - f)) * T), 'feather', { value });
    }
};
const checkpoint = col => rect('checkpoint', px(col), floorY(surfaceRow(col)) - 2 * T, T, 2 * T, 'checkpoint');
const surface = (kind, from, to) => {
    let top = Infinity, bottom = -Infinity;
    for (let x = px(from); x < px(to); x += 1) { const y = surfaceY(x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
    rect('surface', px(from), top - T, px(to) - px(from), bottom - top + T, kind, { kind });
};
/** A snow cap: the bottom of the snow on a spruce's bough, `up` tiles over the ground at column `col` (its centre). */
const snowCap = (col, up) => point('snow-cap', px(col) + T / 2, surfaceY(px(col) + T / 2) - up * T, 'snow-cap');
const crosser = (kind, col) => point('crosser', px(col) + T / 2, surfaceY(px(col) + T / 2), kind, { kind });

point('spawn', 5 * T, floorY(surfaceRow(5)), 'spawn');                 // where the cat gets on the sled (the opening pushes it here)

// A
feather(12, 0.3); feather(14, 0.3); feather(16, 0.3);
thing('bump', marks.a1.col + 5, 10, 4);
arc(marks.a2.col + 5, marks.a2.col + 10, 1.6, 1, 4);
thing('sled-rock', marks.a2.col + 7, 12, 10);
thing('stump', marks.a3.col + 3, 12, 12);
feather(marks.even.col + 3, 1.5, 5);
crosser('hare', marks.a4.col + 9);
thing('sled-rock', marks.cp1.col + 3, 12, 10);
checkpoint(marks.cp1.col + 11);

// B
arc(marks.k1.col + 1, marks.k1.col + 9, 1.5, 5, 2);
surface('ice', marks.b1.col, marks.b1.col + 12);       // (it keeps the speed: a gentle slope is enough)
feather(marks.b1.col + 2, 0.3); feather(marks.b1.col + 3, 0.3); feather(marks.b1.col + 4, 0.3);
branch(marks.b2.col + 3);
feather(marks.b2.col + 3.5, 0.3); feather(marks.b2.col + 4.5, 0.3);
thing('log', marks.b4.col + 4, 28, 8);           // into the flat: a jump off the slope above it would be low
arc(marks.k2.col + 1, marks.k2.col + 9, 1.5, 1, 3);
surface('powder', marks.b5.col, marks.b5.col + 8);
// The spruce to duck under (2026-12-19: moved here from the powder slope, where a sled flying off k2 met it in the air)
// and the bump: REACT_S or more past k2's farthest landing (cp2 + 0.5, from the simulation).
branch(marks.cp2.col + 11);
thing('bump', marks.cp2.col + 15, 10, 4);
checkpoint(marks.cp2.col + CP2_FLAT - 3);

// C: the fork. Upper: gold feathers, the drift with the golden fish (a secret room: the drift's lower rows are fake snow,
// entered from the left; the sled rides through). Lower: blue feathers, a bump.
feather(f1.u1.col + 4, 0.6, 10, f1.upper);
arc(f1.uk.col + 1, f1.uk.col + 6, 1.2, 5, 2, f1.upper);
const DRIFT_HOLLOW = DRIFT_ROWS - 1;
rect('secret', px(drift.col), floorY(drift.row - DRIFT_HOLLOW), px(7), DRIFT_HOLLOW * T, 'drift', { entrance: 'left' });
point('treasure', px(drift.col + 3) + T / 2, floorY(drift.row) - 8, 'treasure');
feather(f1.c1.col + 2, 0.3); feather(f1.c1.col + 3, 0.3); feather(f1.c1.col + 4, 0.3);
thing('bump', f1.c2.col + 4, 10, 4);          // REACT_S past the kicker's hop landing (near c1's end at full speed)
feather(f1.c2.col + 2, 0.3); feather(f1.c2.col + 3, 0.3);
checkpoint(marks.cp3.col + 11);

// D
surface('grass', marks.d1.col, marks.d1.col + 12);
feather(marks.d1.col + 2, 0.3); feather(marks.d1.col + 3, 0.3);
snowCap(marks.d1.col + 9, 5);
point('yarn', px(marks.d2.col + 2) + T / 2, floorY(marks.d2.row) - T, 'yarn');
crosser('deer', marks.d2.col + 12);
surface('mud', marks.d3.col + 2, marks.d3.col + 10);
snowCap(marks.d3.col + 6, 5);
thing('sled-rock', marks.d4.col + 4, 12, 10);
arc(marks.d4.col + 2, marks.d4.col + 7, 1.6, 1, 3);
rect('cue', px(marks.d4.col), floorY(marks.d4.row) - 4 * T, 2 * T, 4 * T, 'owl-far', { cue: 'owl-far' });     // the owl hoots far off
// The second fork. Upper: gold feathers, a silver arc, a spruce bowed over the long flat (duck, feathers under it).
// Lower: a hare.
feather(f2.u1.col + 4, 0.6, 10, f2.upper);
arc(f2.uk.col + 1, f2.uk.col + 6, 1.2, 5, 2, f2.upper);
feather(f2.top.col + 2, 0.6, 10, f2.upper);
branch(f2.top.col + 8.5, 12, f2.upper);         // REACT_S past the upper kicker's farthest landing (top − 1)
feather(f2.top.col + 9, 0.3, 1, f2.upper);
crosser('hare', f2.c2.col + 5);                 // past the kicker's hop: at full speed it lands near c1's end
feather(f2.c2.col + 2, 0.3); feather(f2.c2.col + 3, 0.3);
checkpoint(marks.cp4.col + 11);

// E
surface('grass', marks.e1.col, marks.e1.col + 12);
thing('bump', marks.e1.col + 4, 10, 4); thing('bump', marks.e1.col + 9, 10, 4);
feather(marks.e1.col + 7.5, 1.5, 10);                                 // gold between the roots (2026-12-24, col 555 row 145)
arc(marks.creek.col + 3, marks.creek.col + 8, 1.4, 5, 2);
surface('needles', marks.e2.col, marks.e3.col + 12);
thing('log', marks.e2.col + E2_LOG, 28, 8);
arc(marks.e2.col + E2_LOG - 2, marks.e2.col + E2_LOG + 4, 1.6, 5, 1);
crosser('deer', marks.e3.col + 12);
// The third fork. Upper: a gold feather, a silver arc, a stump on the long flat with a gold feather over it. Lower: a deer.
feather(f3.u1.col + 4, 0.6, 10, f3.upper);
arc(f3.uk.col + 1, f3.uk.col + 6, 1.2, 5, 2, f3.upper);
thing('stump', f3.top.col + 8.5, 12, 12, f3.upper);     // REACT_S past the upper kicker's farthest landing
feather(f3.top.col + 9, 2.2, 10, f3.upper);
crosser('hare', f3.c2.col + 5);                 // (as in the second fork; a deer here, after a 1:4 slope, was too tall to jump)
checkpoint(marks.cp5.col + 11);

// F: the gauntlet, the last jump, the foot.
branch(marks.g1.col + G.DUCK1);
feather(marks.g1.col + G.DUCK1 + 0.5, 0.3); feather(marks.g1.col + G.DUCK1 + 1.5, 0.3);
thing('sled-rock', marks.g1.col + G.ROCK, 12, 10);
arc(marks.g1.col + G.ROCK - 2, marks.g1.col + G.ROCK + 3, 1.6, 1, 3);
crosser('hare', marks.g1.col + G.HARE);
branch(marks.g1.col + G.DUCK2);
feather(marks.g1.col + G.DUCK2 + 0.5, 0.3); feather(marks.g1.col + G.DUCK2 + 1.5, 0.3);
point('yarn', px(marks.cp6.col + 4) + T / 2, floorY(marks.cp6.row) - T, 'yarn');
checkpoint(marks.cp6.col + 11);

// G: gauntlet 2, the pit, gauntlet 3.
branch(marks.h1.col + H1.DUCK);
feather(marks.h1.col + H1.DUCK + 0.5, 0.3); feather(marks.h1.col + H1.DUCK + 1.5, 0.3);
thing('stump', marks.h1.col + H1.STUMP, 12, 12);
feather(marks.h1.col + H1.STUMP + 0.5, 2.2, 5);
crosser('deer', marks.h1.col + H1.DEER);
thing('log', marks.h1.col + H1.LOG, 28, 8);
arc(marks.h1.col + H1.LOG - 2, marks.h1.col + H1.LOG + 4, 1.6, 1, 3);
arc(marks.pit.col - 1, marks.pit.col + PIT.GAP + 2, 1.4, 5, 2);
thing('sled-rock', marks.h2.col + H2.ROCK, 12, 10);
branch(marks.h2.col + H2.DUCK);
feather(marks.h2.col + H2.DUCK + 0.5, 0.3); feather(marks.h2.col + H2.DUCK + 1.5, 0.3);
crosser('hare', marks.h2.col + H2.HARE);
thing('log', marks.h2.col + H2.LOG, 28, 8);
arc(marks.h2.col + H2.LOG - 2, marks.h2.col + H2.LOG + 4, 1.6, 1, 3);

arc(marks.last.col - 1, marks.foot.col + 3, 1.6, 5, 3);
surface('grass', marks.foot.col, W);
const leavesCol = marks.foot.col + LEAVES_DX;
const goalCol = leavesCol + 3;
if (goalCol + 3 > W) throw new Error('the foot is too short for the leaves and the goal');
rect('goal', px(goalCol), floorY(surfaceRow(goalCol)) - 3 * T, 3 * T, 3 * T, 'goal');

// Step 10: the story. The summit: the old sled parked left of the spawn (the cat starts on foot behind it, pushes it to
// the spawn: SLED_STORY.PUSH_DX = 23 px between their centres), the signpost at the edge where the slope starts, the bird
// that flies in onto the sled and off down the hill. The foot: the leaf pile the sled stops in (a `scene` zone in it), the
// bird by the goal.
const PUSH_DX = 23, SPAWN_X = 5 * T;
const place = (name, x) => point('place', x, floorY(surfaceRow(Math.floor(x / T))), name);
place('sled-parked', 36);
place('sled-find', 36 - PUSH_DX);
place('sled-pushed', SPAWN_X - PUSH_DX);
place('summit-edge', px(7) + 2);
point('prop', px(6) + 8, floorY(surfaceRow(6)), 'signpost');
point('bird', 36, floorY(surfaceRow(2)) - 8, 'sled-find', { arrives: true, opening: true, down: true });     // on the parked sled's slats
const LEAVES_X = px(leavesCol) + 8;
point('prop', LEAVES_X, floorY(surfaceRow(leavesCol)), 'leaves', { front: true });
rect('scene', LEAVES_X - 12, floorY(surfaceRow(leavesCol)) - 3 * T, 8, 3 * T, 'sled-end', { script: 'sled-end' });   // the sled's front well in the leaves
place('sled-out', px(leavesCol + 2) + 6);       // where the cat lands, out over the leaves
point('bird', px(goalCol + 2) + 8, floorY(surfaceRow(goalCol + 2)), 'sled-end');

// ── The map ──────────────────────────────────────────────────────────────────────────────────
// Every tile collides (slope tiles too, as squares: the walking cat steps down them; the sled rides their profiles).
// No decor layer: the map is wide and tall, and a layer of zeros would weigh as much as the ground (Game skips it).
const TILES = BAND_TILES * 3;
const collides = Array.from({ length: TILES }, (_, i) => ({ id: i, properties: [{ name: 'collides', type: 'bool', value: true }] }));
const map = {
    compressionlevel: -1, type: 'map', version: '1.10', tiledversion: '1.11.0', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, width: W, height: H, tilewidth: T, tileheight: T, nextlayerid: 4, nextobjectid: id,
    layers: [
        { id: 1, name: 'ground', type: 'tilelayer', x: 0, y: 0, width: W, height: H, opacity: 1, visible: true, data },
        { id: 2, name: 'objects', type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects }
    ],
    tilesets: [{ firstgid: 1, name: 'sled', image: '../../public/assets/own/tiles/sled.png', imagewidth: 112, imageheight: TILES / 7 * T, tilewidth: 16, tileheight: 16, tilecount: TILES, columns: 7, margin: 0, spacing: 0, tiles: collides }]
};
const json = JSON.stringify(map) + '\n';
writeFileSync('src/levels/sled.json', json);
const points = objects.filter(o => o.type === 'feather').reduce((s, o) => s + o.properties[0].value, 0);
console.log(`src/levels/sled.json  ${W}×${H}, ${(json.length / 1024).toFixed(1)} KB, ${objects.length} objects, feathers ${objects.filter(o => o.type === 'feather').length} = ${points} points`);
console.log(Object.entries({ ...marks, ...Object.fromEntries([f1, f2, f3].flatMap((f, i) => ["fork","lip","c1","c2","c3","u1","uk","u2","top","uEnd"].map(k => [`f${i + 1}.${k}`, f[k]]))) }).map(([k, m]) => `${k} ${m.col}/${m.row}`).join("  "));
