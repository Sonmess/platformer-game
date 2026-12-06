// The map of the night in the deep woods (level 5 `night`, M14 step 11): `node tools/night-map.mjs` writes
// src/levels/night.json (the JSON stays the source of truth for the game and opens in Tiled; this script is how it was
// laid out, so a change of the layout goes here and the script runs again). 220 columns × 17 rows of 16 px, the floor's
// top at row 15. Six stretches, a checkpoint (big glowing mushrooms) before each of the last five:
//   0–37    the web and the first steps into the dark (the firefly freed by the claw, a mushroom, a pit, a ledge, a spider)
//   38–75   mushrooms and the first toads (a pit, a hedgehog, a step up to a high ledge with the gold feather)
//   76–115  spiders over the pits (one over a pit, one past a ledge in a pit, one over a feather, one at a landing; the yarn)
//   116–149 a toad stuns the firefly (a cue zone, no scene); a stretch by the cat's own eyes (a pit, a hedgehog), its light back
//   150–185 moths and the marsh (rotten planks over the water, a toad, the hollow tree with the golden fish, a raft)
//   186–219 up the hill over the lake: the swarm comes and the night lifts; down at the shore the boat with the bird
import { writeFileSync } from 'node:fs';

const W = 220, H = 17, T = 16, FLOOR = 15;
const solid = Array.from({ length: W }, () => new Array(H).fill(false));

/** Ground from row `top` down to the map's bottom. */
function ground (c0, c1, top = FLOOR) { for (let c = c0; c <= c1; c++) for (let r = top; r < H; r++) solid[c][r] = true; }
/** A one-row ledge in the air. */
function ledge (c0, c1, row) { for (let c = c0; c <= c1; c++) solid[c][row] = true; }

// ── Terrain ──────────────────────────────────────────────────────────────────────────────────
// Pits: 21–23 · 50–53 · 80–83 · 89–95 (a ledge in it) · 102–105 · 131–133 · 143–144 · 156–163 (planks) · 178–183 (raft) · the lake 210–219.
for (const [a, b] of [[0, 20], [24, 49], [54, 79], [84, 88], [96, 101], [106, 130], [134, 142], [145, 155], [164, 177], [184, 209]]) ground(a, b);
ledge(27, 30, 12);                          // A: the first ledge (silver feather), the firefly shows the way up
ledge(63, 64, 12); ledge(66, 69, 9);        // B: a step, then the high ledge (gold feather)
ledge(91, 93, 13);                          // C: the ledge in the pit, a spider over it
// F: the hill over the lake, in steps of two tiles each way.
ground(191, 193, 13); ground(194, 196, 11); ground(197, 204, 9); ground(205, 206, 11); ground(207, 207, 13);

// Autotiling (the Tall Forest gid layout of every tile style): tops 37/38/39, the inside 44/45/46 (left / middle / right);
// outside the map sideways counts as solid, so the map's edges get no rims.
const at = (c, r) => c < 0 || c >= W ? r >= FLOOR : r >= 0 && r < H && solid[c][r];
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
const mid = col => col * T + T / 2;         // its middle
const floorY = (row = FLOOR) => row * T;

const feather = (col, row, value = 1) => point('feather', col * T, row * T, 'feather', { value });       // col/row may be fractions (centre)
const checkpoint = col => rect('checkpoint', px(col), floorY() - 2 * T, T, 2 * T, 'checkpoint');
const glow = (col, row = FLOOR) => point('glow', mid(col), floorY(row));
const toad = col => point('toad', mid(col), floorY());
const spider = (col, row) => point('spider', col * T, row * T);
const hedgehog = (c0, c1) => rect('hedgehog', px(c0), floorY() - T, (c1 - c0 + 1) * T, T, 'hedgehog');
const path = (x, y, pts) => objects.push({ id: id++, name: '', type: 'firefly-path', x, y, width: 0, height: 0, rotation: 0, visible: true, polyline: pts.map(([px_, py]) => ({ x: px_, y: py })) });
const scene = (col, script, row = 11) => rect('scene', px(col), row * T, T, (FLOOR - row) * T, script, { script });
const place = (name, x, y = floorY()) => point('place', x, y, name);
/** A zone firing a night cue once as the cat walks through (no scene: the player keeps the cat). */
const cue = (col, name, row = 11) => rect('cue', px(col), row * T, T, (FLOOR - row) * T, name, { cue: name });

point('spawn', 88, floorY(), 'spawn');
rect('web', 144, 176, 16, 64);
place('web-near', 120);

// A — the web and the first steps into the dark.
feather(13.5, 13.5); feather(15, 13.5); feather(16.5, 13.5);
glow(18);
feather(22.5, 12);
path(400, 208, [[0, 0], [40, -24], [64, -40]]);
feather(28.5, 10.5, 5);
spider(33.5, 7);
glow(36);
checkpoint(38);

// B — mushrooms and the first toads.
glow(41);
feather(43.5, 13.5); feather(44.5, 13.5);
toad(46);
glow(49);
feather(51.5, 12);
hedgehog(55, 60);
path(1024, 208, [[0, 0], [24, -48], [56, -80]]);       // clear of the hedgehog: the cat can wait for it at col 63
glow(68, 9);
feather(67.5, 7.5, 10);
toad(71);
feather(73, 13.5); feather(74, 13.5);
glow(74);
checkpoint(76);

// C — spiders over the pits.
spider(81.5, 6);
feather(81.5, 12);
feather(85.5, 13.5);
point('yarn', px(86) + T / 2, floorY() - 8);
glow(87);
path(1408, 208, [[0, 0], [72, -18], [152, -8]]);
spider(94.5, 7);                            // over the gap past the ledge: a cat waiting on the ledge is safe, one jumping on passes under
feather(92, 11.5, 5);
glow(97);
spider(99.5, 7);
feather(99.5, 13.5, 5);
spider(107.5, 7);
glow(109);
feather(110.5, 13.5); feather(111.5, 13.5); feather(112.5, 13.5);
glow(113);
checkpoint(116);

// D — the toad of the scene, the dark stretch, the light back.
glow(118);
cue(123, 'toad-lick');                      // the toad ahead licks at once: the firefly stunned, dark until …
toad(126);
feather(128.5, 13.5); feather(129.5, 13.5);
feather(132, 12, 5);
hedgehog(136, 141);
cue(146, 'firefly-wake');                   // … here, past the dark stretch
feather(146.5, 13.5);
glow(148);
checkpoint(150);

// E — moths and the marsh.
glow(152);
point('moths', 2472, 176);
rect('crumble', px(158), floorY(13), 2 * T, T, 'crumble');
rect('crumble', px(161), floorY(12), 2 * T, T, 'crumble');
feather(159, 11.5);
feather(162, 9.5, 10);
glow(165);
feather(166.5, 13.5); feather(167.5, 13.5);
toad(168);
glow(171);
path(2752, 208, [[0, 0], [24, -12], [48, -10]]);
point('hollow', mid(174), floorY());
point('treasure', mid(174), floorY() - 34);
path(2832, 208, [[0, 0], [72, -20], [128, -8]]);
rect('platform', px(178), floorY(13), 6 * T, T, 'platform', { tiles: 2 });
feather(181, 11, 5);
checkpoint(186);

// F — up the hill over the lake; the swarm; the shore and the boat.
glow(188);
path(3032, 208, [[0, 0], [56, -40], [104, -72], [160, -88]]);
feather(192, 11.5);
spider(195.5, 5);
feather(195.5, 9.5);
glow(198, 9);
scene(199, 'swarm-lake', 5);
place('hilltop', 3240, floorY(9));
feather(200.5, 7.5, 10);
feather(203.5, 7.5);
point('swarm', 3440, 120);
scene(208, 'boat-bird');
place('shore', 3336);
rect('goal', 3376, 192, 48, 48, 'goal');
point('bird', 3386, 230, 'bird-boat', { arrives: true });
place('lantern', 3416, 211);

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
writeFileSync('src/levels/night.json', JSON.stringify(map) + '\n');
const points = objects.filter(o => o.type === 'feather').reduce((s, o) => s + o.properties[0].value, 0);
console.log(`src/levels/night.json  ${W}×${H}, ${objects.length} objects, feathers ${objects.filter(o => o.type === 'feather').length} = ${points} points`);
