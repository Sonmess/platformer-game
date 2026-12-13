// The map of the sled ride down the hill (level 8 `sled`, M16, ADR 0022): `node tools/sled-map.mjs` writes
// src/levels/sled.json (the JSON stays the source of truth for the game and opens in Tiled; this script is how it was
// laid out, so a change of the layout goes here and the script runs again).
// The ground is a line of segments (flat, down, up, a gap), each column one tile wide; a slope uses the slope tiles of
// the `sled` tile style (tools/tiles.mjs, profiles in SLOPE.PROFILES): 1:1 drops a tile per column, 1:2 half, 1:4 a
// quarter. Everything under the surface is ground. The fork's upper path is a second line of segments: snow ledges one
// tiles thick over the lower path.
// The level (step 11), five sections, a checkpoint on a flat between each two:
//  A  the summit (the story, cols 0–7) and the first slopes: a bump (a stumble only), the first rock (jump), a stump and
//     a bump, the hump; checkpoint 1.
//  B  steep snow: a kicker over a pit, ice under a branch (duck), a branch low over a flat (feathers under it), powder,
//     a log, a second kicker over a pit, a branch; checkpoint 2.
//  C  the fork: a jump off the fork's kicker lands on the upper path (snow ledges, a kicker between them, gold feathers,
//     the snowdrift: ride into it, the golden fish is inside), the lower path (no jump) is safe; they meet again;
//     checkpoint 3.
//  D  melting snow (tile band 1): grass and mud, snow caps from spruces (brake), the yarn ball, the hare (meow), a rock;
//     checkpoint 4. The owl hoots far off.
//  E  the forest (band 2): wet grass and roots, the creek (jump the gap), needles and a log, the deer (meow), the flat at
//     the foot: the leaf pile and the goal.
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
marks.a3 = mark(); flat(12);                    // a stump, then a bump
down(1, 3);
marks.hump = mark(); up(2, 4); flat(2); down(2, 4);     // the hump
down(4, 8);
marks.cp1 = mark(); flat(14);                   // a rock, then checkpoint 1

// B: steep snow.
down(4, 4); down(2, 8); down(1, 6);             // speed for the kicker (also from a respawn)
flat(2);
marks.k1 = mark(); up(2, 2); gap(6, 3);         // a kicker over a pit
down(4, 8);
marks.b1 = mark(); down(4, 12);                 // ice; a branch over it
marks.b2 = mark(); flat(8);                     // a branch low over the flat, blue feathers under it
down(2, 4);
marks.b3 = mark(); down(2, 8);
marks.b4 = mark(); flat(14);                    // a log (a fast jump over it still lands on this flat)
down(2, 8); down(1, 4);
flat(3);
marks.k2 = mark(); up(2, 2); gap(6, 3);         // the second kicker over a pit
down(4, 8);
marks.b5 = mark(); down(2, 8);                  // powder, a branch over it
marks.cp2 = mark(); flat(14);                   // a bump, then checkpoint 2

// C: the fork.
down(4, 4); down(2, 8); down(1, 6);
flat(2);
marks.fork = mark(); up(2, 4);                  // the fork's kicker: a jump off its lip lands on the upper path
marks.lip = mark();
down(1, 6);                                     // the lower path dives under the upper one …
marks.c1 = mark(); flat(10);                    // … blue feathers, a bump
down(4, 8);
marks.c2 = mark(); flat(6);
down(2, 8);
marks.c3 = mark(); down(2, 12);                 // the upper path drops back onto this slope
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

// E: the forest.
marks.bandE = mark();
down(4, 4); down(2, 10);
marks.e1 = mark(); flat(12);                    // wet grass and roots (bumps)
down(2, 10); down(1, 4);
marks.creek = mark(); flat(4); gap(4, 1);       // the creek: jump it
marks.e2 = mark(); flat(12);                    // needles; a log
down(2, 6);
marks.e3 = mark(); flat(12);                    // the deer
down(1, 4);
marks.foot = mark(); flat(36);                  // the foot: the leaf pile and the goal
const W = main.col;
const H = main.row + 12;

// The upper path of the fork: snow ledges LEDGE_ROWS tiles thick, above the lower path (which keeps at least LEDGE_CLEAR rows
// under them). Its first ledge starts ENTRY_DX columns after the lip, ENTRY_UP rows above it: out of reach of the
// kicker's own hop, in reach of a jump off it.
const ENTRY_DX = 4, ENTRY_UP = 2, LEDGE_CLEAR = 3, LEDGE_ROWS = 2;
const upper = line(marks.lip.col + ENTRY_DX, marks.lip.row - ENTRY_UP);
marks.u1 = upper.mark(); upper.flat(6);         // the first ledge: a gold feather
upper.down(2, 6);
upper.flat(2);
marks.uk = upper.mark(); upper.up(2, 2); upper.gap(3, 1);  // a kicker to the second ledge (a fall = onto the lower path)
marks.u2 = upper.mark(); upper.down(2, 4); upper.flat(4);
marks.drift = upper.mark(); upper.flat(7);      // the snowdrift (the golden fish inside)
upper.flat(3);
marks.uEnd = upper.mark();                      // the ledge ends: off onto the lower path's slope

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
upper.cols.forEach((c, x) => {
    if (!c) return;
    const below = main.cols[x];
    if (below && below.row - c.row < LEDGE_CLEAR + LEDGE_ROWS) throw new Error(`the upper path at col ${x} (row ${c.row}) is too close to the lower (row ${below.row})`);
    for (let r = c.row; r < c.row + LEDGE_ROWS; r++) solid[x][r] = true;
    slopeGid[x][c.row] = c.gid;
});
const driftTop = marks.drift.row - DRIFT_ROWS;
for (let x = marks.drift.col; x < marks.drift.col + 7; x++) for (let r = driftTop; r < marks.drift.row; r++) solid[x][r] = true;
// Autotiling (the Tall Forest gid layout of every tile style): tops 37/38/39, the inside 44/45/46, the underside of a
// ledge 51/52/53 (left / middle / right); outside the map sideways counts as the edge column, so the map's edges get no
// rims; the ground's cut-off FILL rows down is never in view and gets none either.
const at = (c, r) => r >= 0 && r < H && solid[Math.min(W - 1, Math.max(0, c))][r];
const isLedge = (c, r) => { const u = upper.cols[c]; return !!u && r >= u.row && r < u.row + LEDGE_ROWS; };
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
const thing = (type, col, w, h) => {
    const x = col * T, bottom = Math.max(surfaceY(x), surfaceY(x + w - 0.01));
    rect(type, x, bottom - h, w, h, type);
};
/** A branch at head height over column `col`: its bottom BRANCH_GAP px over the highest ground under it (a ducking cat,
 *  SLED.BOX.DUCK_HEIGHT 7, passes; a sitting one, 14, does not). */
const BRANCH_GAP = 10;
const branch = (col, w = 12) => {
    const x = col * T, top = Math.min(surfaceY(x), surfaceY(x + w - 0.01));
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
thing('bump', marks.a3.col + 9, 10, 4);
feather(marks.hump.col + 5, 2, 5);
thing('sled-rock', marks.cp1.col + 3, 12, 10);
checkpoint(marks.cp1.col + 11);

// B
arc(marks.k1.col + 1, marks.k1.col + 9, 1.5, 5, 2);
surface('ice', marks.b1.col, marks.b1.col + 12);       // (it keeps the speed: a gentle slope is enough)
feather(marks.b1.col + 2, 0.3); feather(marks.b1.col + 3, 0.3); feather(marks.b1.col + 4, 0.3);
branch(marks.b1.col + 6);
branch(marks.b2.col + 3);
feather(marks.b2.col + 3.5, 0.3); feather(marks.b2.col + 4.5, 0.3);
thing('log', marks.b4.col + 4, 28, 8);           // into the flat: a jump off the slope above it would be low
arc(marks.k2.col + 1, marks.k2.col + 9, 1.5, 1, 3);
surface('powder', marks.b5.col, marks.b5.col + 8);
branch(marks.b5.col + 4);
thing('bump', marks.cp2.col + 3, 10, 4);
checkpoint(marks.cp2.col + 11);

// C: the fork. Upper: gold feathers, the drift with the golden fish (a secret room: the drift's lower rows are fake snow,
// entered from the left; the sled rides through). Lower: blue feathers, a bump.
feather(marks.u1.col + 4, 0.6, 10, upper);
arc(marks.uk.col + 1, marks.uk.col + 6, 1.2, 5, 2, upper);
const DRIFT_HOLLOW = DRIFT_ROWS - 1;
rect('secret', px(marks.drift.col), floorY(marks.drift.row - DRIFT_HOLLOW), px(7), DRIFT_HOLLOW * T, 'drift', { entrance: 'left' });
point('treasure', px(marks.drift.col + 3) + T / 2, floorY(marks.drift.row) - 8, 'treasure');
feather(marks.c1.col + 2, 0.3); feather(marks.c1.col + 3, 0.3); feather(marks.c1.col + 4, 0.3);
thing('bump', marks.c1.col + 6, 10, 4);
feather(marks.c2.col + 2, 0.3); feather(marks.c2.col + 3, 0.3);
checkpoint(marks.cp3.col + 11);

// D
surface('grass', marks.d1.col, marks.d1.col + 12);
feather(marks.d1.col + 2, 0.3); feather(marks.d1.col + 3, 0.3);
snowCap(marks.d1.col + 9, 5);
point('yarn', px(marks.d2.col + 2) + T / 2, floorY(marks.d2.row) - T, 'yarn');
crosser('hare', marks.d2.col + 12);
surface('mud', marks.d3.col + 2, marks.d3.col + 10);
snowCap(marks.d3.col + 6, 5);
thing('sled-rock', marks.d4.col + 4, 12, 10);
arc(marks.d4.col + 2, marks.d4.col + 7, 1.6, 1, 3);
rect('cue', px(marks.d4.col), floorY(marks.d4.row) - 4 * T, 2 * T, 4 * T, 'owl-far', { cue: 'owl-far' });     // the owl hoots far off
checkpoint(marks.cp4.col + 11);

// E
surface('grass', marks.e1.col, marks.e1.col + 12);
thing('bump', marks.e1.col + 4, 10, 4); thing('bump', marks.e1.col + 9, 10, 4);
arc(marks.creek.col + 3, marks.creek.col + 8, 1.4, 5, 2);
surface('needles', marks.e2.col, marks.e3.col + 12);
thing('log', marks.e2.col + 6, 28, 8);
arc(marks.e2.col + 4, marks.e2.col + 10, 1.6, 5, 1);
crosser('deer', marks.e3.col + 8);
surface('grass', marks.foot.col, W);
feather(marks.foot.col + 4, 0.3); feather(marks.foot.col + 5, 0.3); feather(marks.foot.col + 6, 0.3);
const goalCol = W - 4;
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
const leavesCol = goalCol - 3;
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
console.log(Object.entries(marks).map(([k, m]) => `${k} ${m.col}/${m.row}`).join('  '));
