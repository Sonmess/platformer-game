// The map of the climb up the hill at first light (level 7 `hill`, M15): `node tools/hill-map.mjs` writes
// src/levels/hill.json (the JSON stays the source of truth for the game and opens in Tiled; this script is how it was
// laid out, so a change of the layout goes here and the script runs again). 150 columns × 63 rows of 16 px (5 screens
// wide, about 4 tall), the foot's top at row 61, going up from the bottom-left to the top-right. Six stretches, a
// checkpoint before each of the last five (step 10, the real map):
//   A  0–44    the jetty and the foot (the boat lands, flat ground to col 29), the first climb under two spruces; no owl
//   B  45–65   the wooded slope: a hedgehog, a trunk up a wall, the first owl in the clearing above (a spruce for cover),
//              a vine up to the rock wall's foot
//   C  66–78   the rock wall, climbed straight up: a vine past a ledge (gold) to the second ledge (a crack in the wall to
//              the golden fish), a lift up to the overhang at the top; the owl at the climbing cat, the ledges as cover
//   D  79–113  the scree: crumbling rocks over a hollow, a zigzag of ledges up (the yarn, the gold off to the left), a snake
//   E  114–125 steps up to the ridge under the last spruce, the owl
//   F  126–149 the ridge and the top: the owl and the wind over two gaps (shallow: a fall costs a jump), the hilltop
//              scene, the dry tree, the goal; the ridge drops at its end (the valley beyond, the chimney smoke)
// A fall costs at most one stretch; nothing kills but the owl and the snake (the water under the jetty is out of reach).
// How it came about: steps 2–9 were a greybox (steps, a cliff with a vine, a wall with a trunk, the ridge); step 3 put the
// boat at the jetty (`exit-jetty.png` at the map's bottom-left: one row of tiles under the boat and the jetty, cols 0–7),
// step 4 the owl's open sky (`owl-sky`), step 5 cover (overhangs, `cover` = tree crowns, spruces since step 8), step 7 the
// wind on the ridge (`wind`, cols 128–144, blowing left, power 50), step 8 the props (`prop`, name = the art), step 9 the
// story (the waiting bird: `bird` with `waits` + `next`; the hilltop scene `hill-top` over cols 140–141 with `landing`, the
// place `summit`, the owl's perch on the dry tree (`owl-perch`, the tree at col 143), the chimney smoke `smoke` under the
// dropped end, cols 148–149 row 16).
import { writeFileSync } from 'node:fs';

const W = 150, H = 63, T = 16, FLOOR = 61;
const solid = Array.from({ length: W }, () => new Array(H).fill(false));

/** Ground from row `top` down to the map's bottom. */
function ground (c0, c1, top = FLOOR) { for (let c = c0; c <= c1; c++) for (let r = top; r < H; r++) solid[c][r] = true; }
/** A one-row ledge in the air. */
function ledge (c0, c1, row) { for (let c = c0; c <= c1; c++) solid[c][row] = true; }

// ── Terrain ──────────────────────────────────────────────────────────────────────────────────
// A: the jetty's planks (the art covers them, the water under them), the foot, two steps of two rows.
for (let c = 0; c <= 7; c++) solid[c][FLOOR] = true;
ground(8, 29);
ground(30, 36, 59); ground(37, 43, 57);
// B: the slope's floor (row 55), a wall of five rows (the trunk at col 53), the clearing on it (row 50), the vine at col 65.
ground(44, 54, 55);
ground(55, 65, 50);
// C: the wall's foot (row 45), the face at col 73 up to the top (row 27): two ledges out of it (rows 39, 33), the
// overhang at the top (rows 27–30), the lift beside them (cols 65–66), the vine at col 67 up to the second ledge (a column
// clear of the ledges, or the climbing cat bumps into them).
ground(66, 72, 45);
ledge(69, 72, 39);
ledge(69, 72, 33);
ledge(68, 72, 27); ledge(68, 72, 28);
ledge(69, 72, 29); ledge(69, 72, 30);         // thick over the second ledge: a cat under it is hidden from the owl (not at col 68: the vine's top hop)
ground(73, 86, 27);
// D: the hollow under the crumbling rocks (cols 87–90, row 30), the scree floor (row 25), the zigzag: up left onto a
// ledge over the wall's top (row 23), up right onto one over the floor (row 21), up onto the next floor (row 19).
ground(87, 90, 30);
ground(91, 102, 25);
ledge(82, 88, 23);
ledge(92, 102, 21);
ground(103, 114, 19);
// E: steps up to the ridge (rows 17, 15), the ridge (row 13) with two shallow gaps in the wind (floors at row 16).
ground(115, 118, 17);
ground(119, 125, 15);
ground(126, 147, 13);
for (const [c0, c1] of [[131, 133], [138, 139]]) for (let c = c0; c <= c1; c++) for (let r = 0; r < H; r++) solid[c][r] = r >= 16;
// F: the ridge drops at its end (the valley beyond, the chimney smoke rising from it).
ground(148, 149, 16);

// Autotiling (the Tall Forest gid layout of every tile style): tops 37/38/39, the inside 44/45/46 (left / middle / right);
// outside the map sideways counts as the edge column, so the map's edges get no rims.
const at = (c, r) => r >= 0 && r < H && solid[Math.min(W - 1, Math.max(0, c))][r];
const data = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!solid[c][r]) { data.push(0); continue; }
    const left = at(c - 1, r), right = at(c + 1, r);
    if (!at(c, r - 1)) data.push(!left ? 37 : !right ? 39 : 38);
    else data.push(!left ? 44 : !right ? 46 : 45);
}

// ── Objects ──────────────────────────────────────────────────────────────────────────────────
const objects = [];
let id = 1;
const props = p => p ? { properties: Object.entries(p).map(([name, value]) => ({ name, type: typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? 'int' : 'string', value })) } : {};
const point = (type, x, y, name = '', p) => objects.push({ id: id++, name, type, point: true, x, y, width: 0, height: 0, rotation: 0, visible: true, ...props(p) });
const rect = (type, x, y, width, height, name = '', p) => objects.push({ id: id++, name, type, x, y, width, height, rotation: 0, visible: true, ...props(p) });
const px = col => col * T;                  // a column's left edge
const floorY = (row = FLOOR) => row * T;

const feather = (col, row, value = 1) => point('feather', col * T, row * T, 'feather', { value });       // col/row may be fractions (centre)
const checkpoint = (col, row = FLOOR) => rect('checkpoint', px(col), floorY(row) - 2 * T, T, 2 * T, 'checkpoint');
const owlSky = (c0, c1, r0, r1) => rect('owl-sky', px(c0), floorY(r0), px(c1 + 1) - px(c0), floorY(r1) - floorY(r0), 'owl-sky');
/** A spruce's zone (7 × 3 tiles, its bottom on the ground at row `r1 + 1`): cover from the owl, and the spruce's art. */
const cover = (c0, c1, r0, r1) => rect('cover', px(c0), floorY(r0), px(c1 + 1) - px(c0), floorY(r1 + 1) - floorY(r0), 'cover');
const wind = (c0, c1, r0, r1, p) => rect('wind', px(c0), floorY(r0), px(c1 + 1) - px(c0), floorY(r1) - floorY(r0), 'wind', p);
const prop = (name, col, row, front) => point('prop', col * T, floorY(row), name, front ? { front: true } : undefined);
const hedgehog = (c0, c1, row) => rect('hedgehog', px(c0), floorY(row) - T, (c1 - c0 + 1) * T, T, 'hedgehog');
const snake = (c0, c1, row) => rect('snake', px(c0), floorY(row) - T, (c1 - c0 + 1) * T, T, 'snake');
const SPRUCE_PX = 96;                       // the spruce's art is this tall, standing 1 px into the ground (HILL.COVER)

point('spawn', 72, floorY(), 'spawn');
// The opening (`hill-landing`): the cat in the boat, the firefly on its lantern (the art's lantern: 6 px in, 41 px down
// from the image's top, 96 px tall), its way home back over the water, the bird on the bank.
point('place', 20, floorY(), 'boat');
point('place', 6, H * T - 96 + 38, 'lantern');
point('place', -96, floorY() - 10 * T, 'firefly-home');
point('bird', 19.5 * T, floorY(), 'hill-start', { opening: true });

// A — the foot and the first climb under the spruces (no owl).
feather(12.5, 59.5); feather(14, 59.5); feather(15.5, 59.5);
cover(30, 36, 56, 58); cover(37, 43, 54, 56);
feather(33, 58); feather(40, 56);
prop('grass', 10.5, FLOOR); prop('grass', 17, FLOOR, true); prop('rock', 24, FLOOR); prop('bush', 27.5, FLOOR);
point('bird', 33.5 * T, floorY(59) + 1 - SPRUCE_PX + 1, 'wait-1', { waits: true, next: 'wait-2' });     // on the first spruce's tip

// B — the wooded slope: past the hedgehog, up the trunk, the owl over the clearing, up the vine.
checkpoint(45, 55);
hedgehog(47, 51, 55);
feather(48, 53); feather(50, 53);
rect('trunk', px(53), floorY(50), T, 5 * T, 'trunk');                 // from the floor (row 55) up to the wall's top (row 50)
feather(53.5, 52, 5);
owlSky(55, 65, 36, 50);
cover(57, 63, 47, 49);
feather(58, 48.5); feather(60, 48.5); feather(62, 48.5);
rect('vine', px(65), floorY(43), T, 7 * T, 'vine');                  // hangs from row 43 down to the clearing (row 50)
feather(65.5, 46); feather(65.5, 44.5);
prop('bush', 44.5, 55, true); prop('rock', 56, 50); prop('grass', 63.5, 50);

// C — the rock wall: the vine past the first ledge (gold) to the second (the crack in the wall, the golden fish), the
// lift up to the overhang; the owl at the climbing cat (its sky starts above the wall's foot).
checkpoint(71, 45);
owlSky(66, 72, 18, 44);
rect('vine', px(67), floorY(33), T, 12 * T, 'vine');                 // from the second ledge's level down to the foot (row 45)
feather(67.5, 41); feather(67.5, 36.5);
feather(71, 37.5, 10);                                               // on the first ledge: a jump off the vine
rect('secret', px(73), floorY(31), 4 * T, 2 * T, 'secret', { entrance: 'left' });
point('treasure', px(75), floorY(32) + T / 2, 'treasure');
rect('platform', px(65), floorY(27), 2 * T, 7 * T, 'platform', { tiles: 2 });    // the lift: its top from row 33 up to row 27
feather(65.9, 30, 5);
feather(70, 25.5); feather(72, 25.5);
prop('rock-small', 69.5, 45);

// D — the scree: over the crumbling rocks (the hollow under them), the zigzag of ledges, past the snake.
checkpoint(78, 27);
prop('rock', 80, 27); prop('bush', 85, 27, true);
point('bird', 80 * T, floorY(27) - 20 + 1, 'wait-2', { waits: true, next: 'wait-3' });                  // on the boulder
feather(83, 25.5);
rect('crumble', px(87), floorY(27), 2 * T, T, 'crumble');
rect('crumble', px(89), floorY(27), 2 * T, T, 'crumble');
feather(88, 25.5); feather(90, 25.5);
feather(98, 23.5, 5);
point('yarn', px(99) + T / 2, floorY(25) - 8, 'yarn');
feather(82.5, 21.5, 10);                                             // the zigzag's first ledge, off to the left
feather(95, 19.5); feather(98, 19.5);
snake(105, 109, 19);
prop('grass', 96, 25);
feather(101.5, 17.5);

// E — up the steps to the ridge under the last spruce, the owl.
checkpoint(113, 19);
prop('rock', 111, 19);
point('bird', 111 * T, floorY(19) - 20 + 1, 'wait-3', { waits: true, next: 'hill-top' });              // on the boulder
owlSky(115, 125, 0, 19);
feather(116, 15.5); feather(117.5, 15.5);
cover(119, 125, 12, 14);
feather(121, 14.5); feather(123, 14.5);

// F — the ridge: the owl and the wind over the gaps (down in a gap the rock hides the cat), then the top.
checkpoint(126, 13);
owlSky(127, 137, 0, 13);
wind(128, 144, 0, 13, { dir: 'left', power: 50 });
feather(128.5, 11.5); feather(132, 11, 5); feather(136, 11.5);
prop('grass', 117, 17); prop('grass', 127.5, 13); prop('bush', 135.5, 13);

// The top: the hilltop scene, the dry tree with the owl's branch (the art's x 15, 44 px above its feet), the goal,
// the chimney smoke rising beyond the drop (where it shows with the camera at the right end).
rect('scene', px(140), floorY(11), 2 * T, 2 * T, 'hill-top', { script: 'hill-top', landing: true });
point('place', 140.5 * T, floorY(13), 'summit');
prop('dead-tree', 143, 13); prop('rock-small', 147.3, 13);
point('owl-perch', 143 * T - 17, floorY(13) - 44, 'owl');
rect('goal', px(145), floorY(13) - 3 * T, 3 * T, 3 * T, 'goal');
point('bird', 147.3 * T, floorY(13) - 10 + 1, 'hill-top', { arrives: true, down: true });              // on the pebble
point('smoke', 149 * T, floorY(16) + 6, 'smoke');

// ── The map ──────────────────────────────────────────────────────────────────────────────────
const collides = Array.from({ length: 72 }, (_, i) => ({ id: i, properties: [{ name: 'collides', type: 'bool', value: true }] }));
const map = {
    compressionlevel: -1, type: 'map', version: '1.10', tiledversion: '1.11.0', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, width: W, height: H, tilewidth: T, tileheight: T, nextlayerid: 4, nextobjectid: id,
    layers: [
        { id: 3, name: 'decor', type: 'tilelayer', x: 0, y: 0, width: W, height: H, opacity: 1, visible: true, data: new Array(W * H).fill(0) },
        { id: 1, name: 'ground', type: 'tilelayer', x: 0, y: 0, width: W, height: H, opacity: 1, visible: true, data },
        { id: 2, name: 'objects', type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects }
    ],
    tilesets: [{ firstgid: 1, name: 'dusk', image: '../../public/assets/own/tiles/dusk.png', imagewidth: 112, imageheight: 208, tilewidth: 16, tileheight: 16, tilecount: 91, columns: 7, margin: 0, spacing: 0, tiles: collides }]
};
writeFileSync('src/levels/hill.json', JSON.stringify(map) + '\n');
const points = objects.filter(o => o.type === 'feather').reduce((s, o) => s + o.properties[0].value, 0);
console.log(`src/levels/hill.json  ${W}×${H}, ${objects.length} objects, feathers ${objects.filter(o => o.type === 'feather').length} = ${points} points`);
