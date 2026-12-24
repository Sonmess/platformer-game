// The map of the climb up the hill at first light (level 7 `hill`, M15): `node tools/hill-map.mjs` writes
// src/levels/hill.json (the JSON stays the source of truth for the game and opens in Tiled; this script is how it was
// laid out, so a change of the layout goes here and the script runs again). 250 columns × 63 rows of 16 px (about 8
// screens wide, 4 tall), the foot's top at row 61, going up from the bottom-left to the top-right. Columns below are the
// map's own (the dev grid's); the letters are the dev sections (`?play=hill&at=B`), a checkpoint before each but A.
// Checkpoints at 85, 122, 157, 210 (2026-12-18: the ones at cols 45, 115 and 180 gone; the level twice as long, two new
// stretches where the owl hunts the cat, crows, the wind in three places):
//   A  0–85    the jetty and the foot (the boat lands, flat ground to col 29), the first climb under two spruces (no owl);
//              the wooded slope: the owl waits on a dry tree (col 50) and wakes as the cat comes up (scene `owl-wake`:
//              "You again?", off up the hill: from here it hunts the cat), the hedgehog, a trunk up a wall, the clearing,
//              then the owl's first hunting ground: a long open run (a crow over it), a gap in the wind (the first), a
//              spruce (the checkpoint under it)
//   B  85–122  on up to the rock wall's foot: a gap with a crow rising and falling in it, a spruce, steps up; the rock wall,
//              climbed straight up: a vine past a ledge (gold) to the second ledge (a crack in the wall to the golden
//              fish), a lift up to the overhang at the top; the owl at the climbing cat, the ledges as cover
//   C  122–157 the scree: a jump over a pit with spikes at its bottom (crumbling rocks over a hollow until 2026-12-22),
//              a zigzag of ledges up (the yarn, the gold off to the left), a snake
//   D  157–210 the high meadow: a long run under a crow, a gap with a crow in it, a spruce, a gap in the wind (the second),
//              a crow over the last run; then the steps up to the ridge under the last spruce; the owl all the way
//   E  210–249 the ridge and the top: the owl and the wind (the third) over two gaps with spikes at their bottom; down
//              into a ravine and up its far wall on a vine in the wind (the fourth: a gust tears the cat off the vine);
//              the summit: the dry tree, old snow, the signpost pointing down the far side (the same one the sled ride
//              starts by), the bird flies onto it, the goal; the ridge drops at its end (the valley, the chimney smoke)
// A fall costs at most one stretch; the gaps but the ridge's are shallow (a fall costs a jump); what kills: the owl, the
// crows, the hedgehog, the snake and the spikes in the ridge's gaps (the water under the jetty is out of reach).
// How it came about: steps 2–9 were a greybox (steps, a cliff with a vine, a wall with a trunk, the ridge); step 3 put the
// boat at the jetty (`exit-jetty.png` at the map's bottom-left: one row of tiles under the boat and the jetty, cols 0–7),
// step 4 the owl's open sky (`owl-sky`), step 5 cover (overhangs, `cover` = tree crowns, spruces since step 8), step 7 the
// wind on the ridge (`wind`, cols 128–144, blowing left, power 50), step 8 the props (`prop`, name = the art), step 9 the
// story (the waiting bird: `bird` with `waits` + `next`; the hilltop scene `hill-top` over cols 140–141 with `landing`, the
// place `summit`, the owl's perch on the dry tree (`owl-perch`, the tree at col 143), the chimney smoke `smoke` under the
// dropped end, cols 148–149 row 16). Those were the columns of the 150-wide map; on 2026-12-18 two stretches went in
// (cols 65–109 between the clearing and the wall, 159–198 between the scree and the steps; the vine up from the clearing
// went), so the wall and the scree are 44 columns further right, the steps and the ridge 84. The same day the owl's dry
// tree at the slope's foot (`owl-perch` 'owl-wake' with `perched`, scene `owl-wake`) and the crows (`crow`).
import { writeFileSync } from 'node:fs';

const W = 250, H = 63, T = 16, FLOOR = 61;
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
// A: the slope's floor (row 55), a wall of five rows (the trunk at col 53), the clearing on it (row 50) and the long run
// on from it, a gap (floor row 52), a platform a row up (row 49). Gaps are 3 columns wide, their far side at most 3 rows
// over their floor (a fall costs a jump).
ground(44, 54, 55);
ground(55, 76, 50);
ground(77, 79, 52);
ground(80, 92, 49);
// B: a gap (floor row 51), up a row (row 48), up two more (row 46), the rock wall's foot one more (row 45).
ground(93, 95, 51);
ground(96, 103, 48);
ground(104, 109, 46);
// B: the wall's foot (row 45), the face at col 117 up to the top (row 27): two ledges out of it (rows 39, 33), the
// overhang at the top (rows 27–30), the lift beside them (cols 109–110), the vine at col 111 up to the second ledge (a
// column clear of the ledges, or the climbing cat bumps into them).
ground(110, 116, 45);
ledge(113, 116, 39);
ledge(113, 116, 33);
ledge(112, 116, 27); ledge(112, 116, 28);
ledge(113, 116, 29); ledge(113, 116, 30);     // thick over the second ledge: a cat under it is hidden from the owl (not at col 112: the vine's top hop)
ground(117, 131, 27);
// C: the pit (cols 132–134, floor row 30, spikes on it: a fall is the end), jumped from the wall's top (row 27) up onto
// the scree floor (row 25); the zigzag: up left onto a ledge over the wall's top (row 22), up right onto one over the
// floor (row 21), up onto the next floor (row 19). 2026-12-22 (playtest): the crumbling rocks over a 4-wide hollow went
// (a cat that fell in could not get out: its far side 5 rows up, and the rocks came back over it); the pit is 3 wide
// like the other gaps, and the ledge over the take-off went a row up (row 23 → 22), so a full jump from the wall's edge
// no longer bumps its head (50 of the jump's 56 px free under it, and the cat is out from under it before the top).
ground(132, 134, 30);
ground(135, 146, 25);
ledge(126, 132, 22);
ledge(136, 146, 21);
ground(147, 170, 19);
// D: the high meadow: a gap (floor row 21), a platform a row up (row 18), a gap (floor row 20), a row up again (row 17)
// to the steps up to the ridge (rows 17, 15), the ridge (row 13) with two gaps in the wind (floors at row 16, spikes on them).
ground(171, 173, 21);
ground(174, 186, 18);
ground(187, 189, 20);
ground(190, 202, 17);
ground(203, 209, 15);
ground(210, 226, 13);
ground(227, 235, 22);                        // E: the ravine (cols 227–235, floor row 22), its far wall up to the summit (row 13)
ground(236, 247, 13);
for (const [c0, c1] of [[215, 217], [222, 223]]) for (let c = c0; c <= c1; c++) for (let r = 0; r < H; r++) solid[c][r] = r >= 16;
// E: the ridge drops at its end (the valley beyond, the chimney smoke rising from it).
ground(248, 249, 16);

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
const spikes = (c0, c1, row) => rect('spikes', px(c0), floorY(row) - T, px(c1 + 1) - px(c0), T, 'spikes');     // on the floor at `row`
const wind = (c0, c1, r0, r1, p) => rect('wind', px(c0), floorY(r0), px(c1 + 1) - px(c0), floorY(r1) - floorY(r0), 'wind', p);
const prop = (name, col, row, front) => point('prop', col * T, floorY(row), name, front ? { front: true } : undefined);
const hedgehog = (c0, c1, row) => rect('hedgehog', px(c0), floorY(row) - T, (c1 - c0 + 1) * T, T, 'hedgehog');
const snake = (c0, c1, row) => rect('snake', px(c0), floorY(row) - T, (c1 - c0 + 1) * T, T, 'snake');
const crow = (c0, c1, r0, r1 = r0) => rect('crow', px(c0), floorY(r0), px(c1 + 1) - px(c0), floorY(r1 + 1) - floorY(r0), 'crow');   // wider: back and forth; taller: up and down
const SPRUCE_PX = 96;                       // the spruce's art is this tall, standing 1 px into the ground (HILL.COVER)

point('spawn', 72, floorY(), 'spawn');
// The opening (`hill-landing`): the cat in the boat, the firefly on its lantern (the art's lantern: 6 px in, 41 px down
// from the image's top, 96 px tall), its way home back over the water, the bird on the bank.
point('place', 20, floorY(), 'boat');
point('place', 6, H * T - 96 + 38, 'lantern');
point('place', -96, floorY() - 10 * T, 'firefly-home');
point('bird', px(19.5), floorY(), 'hill-start', { opening: true });

// A — the foot and the first climb under the spruces (no owl).
feather(12.5, 59.5); feather(14, 59.5); feather(15.5, 59.5);
cover(30, 36, 56, 58); cover(37, 43, 54, 56);
feather(33, 58); feather(40, 56);
prop('grass', 10.5, FLOOR); prop('grass', 17, FLOOR, true); prop('rock', 24, FLOOR); prop('bush', 27.5, FLOOR);
point('bird', px(33.5), floorY(59) + 1 - SPRUCE_PX + 1, 'wait-1', { waits: true, next: 'wait-2' });     // on the first spruce's tip

// A — the wooded slope: the owl waits on a dry tree (its branch: the art's x 15, 44 px above its feet); landing on the
// slope (cols 44–46) wakes it (scene `owl-wake`: it says its line and flies off up the hill). Past the hedgehog (it
// walks under the tree, clear of where the scene stops the cat), up the trunk, the owl over the clearing and the long
// run on from it (a crow at head height over it), over the gap, under the spruce (the checkpoint, out of the owl's sky).
prop('dead-tree', 50, 55);
point('owl-perch', px(50) - 17, floorY(55) - 44, 'owl-wake', { perched: true });
rect('scene', px(44), floorY(53), 3 * T, 2 * T, 'owl-wake', { script: 'owl-wake', landing: true });
hedgehog(48, 52, 55);
feather(48, 53); feather(50, 53);
rect('trunk', px(53), floorY(50), T, 5 * T, 'trunk');                 // from the floor (row 55) up to the wall's top (row 50)
feather(53.5, 52, 5);
owlSky(55, 83, 34, 53);
cover(57, 63, 47, 49);
feather(58, 48.5); feather(60, 48.5); feather(62, 48.5);
crow(66, 75, 48);
wind(72, 82, 38, 53, { dir: 'left', power: 50 });                    // against the cat over the gap (the first of three winds)
feather(68, 48.5); feather(71, 48.5); feather(74, 48.5);
feather(78, 47);                                                     // over the gap
cover(82, 88, 46, 48);
checkpoint(85, 49);
feather(84, 47.5); feather(87, 47.5);
prop('bush', 44.5, 55, true); prop('rock', 56, 50); prop('grass', 65.5, 50); prop('rock-small', 78, 52);

// B — on to the wall: over a gap with a crow rising and falling in it (the gold over it), under a spruce, up the steps.
owlSky(88, 116, 18, 53);                                             // on to the wall and up it (the wall's foot too)
feather(90.5, 47.5);
crow(94, 94, 40, 50);
feather(94, 44, 5);
cover(97, 103, 45, 47);
feather(99, 46.5); feather(101, 46.5);
feather(106, 44.5); feather(108, 44.5);
prop('grass', 104.5, 46);

// B — the rock wall: the vine past the first ledge (gold) to the second (the crack in the wall, the golden fish), the
// lift up to the overhang; the owl at the climbing cat (its sky goes on from the way to the wall).
rect('vine', px(111), floorY(33), T, 12 * T, 'vine');                // from the second ledge's level down to the foot (row 45)
feather(111.5, 41); feather(111.5, 36.5);
feather(115, 37.5, 10);                                              // on the first ledge: a jump off the vine
rect('secret', px(117), floorY(31), 4 * T, 2 * T, 'secret', { entrance: 'left' });
point('treasure', px(119), floorY(32) + T / 2, 'treasure');
rect('platform', px(109), floorY(27), 2 * T, 7 * T, 'platform', { tiles: 2 });   // the lift: its top from row 33 up to row 27
feather(109.9, 30, 5);
feather(114, 25.5); feather(116, 25.5);
prop('rock-small', 113.5, 45);

// C — the scree: over the pit (spikes at its bottom), the zigzag of ledges, past the snake; the owl over it
// all (2026-12-18: it left the cat alone from the wall's top to the meadow), the ledges overhead the cover.
checkpoint(122, 27);
owlSky(124, 155, 6, 30);
prop('rock', 124, 27); prop('bush', 129, 27, true);
point('bird', px(124), floorY(27) - 20 + 1, 'wait-2', { waits: true, next: 'wait-3' });                // on the boulder
feather(127, 25.5);
spikes(132, 134, 30);                                                // the pit's floor: a fall is the end
feather(132.5, 24.5); feather(134, 24);                              // on the jump's arc over the pit
feather(142, 23.5, 5);
point('yarn', px(143) + T / 2, floorY(25) - 8, 'yarn');
feather(126.5, 20.5, 10);                                           // the zigzag's first ledge, off to the left
feather(139, 19.5); feather(142, 19.5);
snake(149, 153, 19);
prop('grass', 140, 25);
feather(145.5, 17.5);

// D — the high meadow: the owl again (its sky from past the checkpoint), a crow over the long run, a gap with a crow in
// it (the gold over it), the spruce, a gap in the wind, a crow over the last run, up the steps to the ridge under the last
// spruce.
checkpoint(157, 19);
prop('rock', 155, 19);
point('bird', px(155), floorY(19) - 20 + 1, 'wait-3', { waits: true, leaveDx: 420, leaveDy: -220 });   // on the boulder; off up the hill (the next one comes at the top)
owlSky(159, 209, 0, 22);
crow(160, 167, 17);
feather(163, 17.5); feather(165, 17.5); feather(169, 17.5);
crow(172, 172, 12, 20);
feather(172.5, 15, 5);
cover(177, 183, 15, 17);
feather(178, 16.5); feather(182, 16.5);
feather(185, 16.5);
feather(188.5, 14.5);
wind(183, 196, 6, 21, { dir: 'left', power: 50, offset: 1800 });     // against the cat over the second gap
crow(191, 199, 15);
feather(193, 15.5); feather(195, 15.5); feather(197, 15.5);
prop('grass', 161, 19); prop('rock-small', 171.5, 21); prop('bush', 185.5, 18); prop('rock-small', 188, 20);
feather(200, 15.5); feather(201.5, 15.5);
cover(203, 209, 12, 14);
feather(205, 14.5); feather(207, 14.5);

// E — the ridge: the owl and the wind over the gaps (spikes at their bottom; down in a gap the rock would hide the cat),
// then the top.
checkpoint(210, 13);
owlSky(211, 221, 0, 13);
wind(212, 226, 0, 13, { dir: 'left', power: 50 });
spikes(215, 217, 16); spikes(222, 223, 16);                          // the gaps' floors: a fall is the end
feather(212.5, 11.5); feather(216, 11, 5); feather(220, 11.5);
prop('grass', 201, 17); prop('grass', 211.5, 13); prop('bush', 219.5, 13);

// The ravine (2026-12-18): down off the ridge, up the far wall on the vine, in the wind (a gust tears the cat off the
// vine: climb it in a lull; a fall lands on the ravine's floor, short of the spikes).
wind(227, 235, 8, 22, { dir: 'left', power: 50, offset: 2000 });
rect('vine', px(235), floorY(13), T, 9 * T, 'vine');                  // from the summit's edge down to the ravine's floor
feather(229.5, 20.5); feather(231.5, 20.5);
feather(230.5, 12.5, 10);                                            // gold over the ravine at the ridge's height: a jump off its end (2026-12-24)
feather(235.5, 19); feather(235.5, 16.5); feather(235.5, 14);
prop('rock-small', 228.5, 22); prop('grass', 232.5, 22);

// The top (2026-12-18, what links the hill to the sled ride): the dry tree, patches of old snow, the signpost (the same
// one the sled ride starts by). The hilltop scene walks the cat to the place `signpost`; the bird flies in onto it, the
// cat reads it, the bird flies off down the far side and the cat after it, into the goal. The chimney smoke rising beyond
// the drop (where it shows with the camera at the right end).
rect('scene', px(237), floorY(11), 2 * T, 2 * T, 'hill-top', { script: 'hill-top', landing: true });
point('place', px(237.5), floorY(13), 'summit');
prop('dead-tree', 240, 13);
prop('snow-small', 241.6, 13); prop('snow', 244.2, 13, true); prop('snow', 246.4, 13); prop('snow-small', 247.6, 13, true);
prop('sign', 243.6, 13);                     // the hill's own key (the sled's prop is 'signpost')
point('place', px(242.7), floorY(13), 'signpost');
rect('goal', px(245), floorY(13) - 3 * T, 3 * T, 3 * T, 'goal');
prop('rock-small', 247.3, 13);
point('bird', px(243.6) + 3, floorY(13) - 25 + 1, 'hill-top', { arrives: true, down: true });          // on the sign's top board
point('smoke', px(249), floorY(16) + 6, 'smoke');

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
