// The map of the night in the deep woods (level 5 `night`, M14 step 11): `node tools/night-map.mjs` writes
// src/levels/night.json (the JSON stays the source of truth for the game and opens in Tiled; this script is how it was
// laid out, so a change of the layout goes here and the script runs again). 320 columns × 17 rows of 16 px, the floor's
// top at row 15. Eight stretches, a checkpoint (big glowing mushrooms) before each of the last seven:
//   0–37    the web and the first steps into the dark (the firefly freed by the claw, a mushroom, a pit, a ledge, a spider)
//   38–75   mushrooms and the first toads (a pit, a hedgehog, a step up to a high ledge with the gold feather)
//   76–143  spiders over the pits (one over a pit, one past a ledge in a pit, one over a feather, one at a landing; the yarn),
//           then the spiders' climb (2026-12-12, 28 columns put in at col 114): a trunk up the first step of a rock wall, a
//           vine up the second, a spider over each; mushrooms on top; down two ledges over a pit on the far side
//   144–177 a toad stuns the firefly (a cue zone, no scene); a stretch by the cat's own eyes (a pit, a hedgehog), its light back
//   178–213 the mushroom path (2026-12-12, 36 columns put in at col 177): a pit crossed by stones (their rims show in the
//           dark) and crumbling planks (they do not: only light shows them); the firefly scouts the way, kindling the
//           mushrooms on the stones, for a cat that waits at the start; a second hollow tree with a golden fish at the end
//   214–248 moths and the marsh (rotten planks over the water, a toad, the hollow tree with the golden fish, a raft)
//   249–285 the toads' pond (2026-12-12, 36 columns put in at col 212): two rafts with a stump between them, a toad on the
//           stump and one on the far bank (each catch douses the firefly: the next raft is hard to see), moths over the pond
//   286–319 up the hill over the lake: the swarm comes and the night lifts; down at the shore the boat with the bird
import { writeFileSync } from 'node:fs';

const W = 320, H = 17, T = 16, FLOOR = 15;
const solid = Array.from({ length: W }, () => new Array(H).fill(false));

/** Ground from row `top` down to the map's bottom. */
function ground (c0, c1, top = FLOOR) { for (let c = c0; c <= c1; c++) for (let r = top; r < H; r++) solid[c][r] = true; }
/** A one-row ledge in the air. */
function ledge (c0, c1, row) { for (let c = c0; c <= c1; c++) solid[c][row] = true; }

// ── Terrain ──────────────────────────────────────────────────────────────────────────────────
// Pits: 21–23 · 50–53 · 80–83 · 89–95 (a ledge in it) · 102–105 · 132–139 (past the climb) · 159–161 · 171–172 · 183–208
// (the mushroom path) · 220–227 (planks) · 242–247 (raft) · the pond 253–279 (a stump at 264–265) · the lake 310–319.
for (const [a, b] of [[0, 20], [24, 49], [54, 79], [84, 88], [96, 101], [106, 131], [140, 158], [162, 170], [173, 182], [209, 219], [228, 241], [248, 252], [280, 309]]) ground(a, b);
ledge(185, 186, 12); ledge(196, 197, 11); ledge(205, 206, 12);     // the mushroom path's stones
ground(264, 265, 13);                       // the toads' pond: the stump between the two rafts
ledge(27, 30, 12);                          // A: the first ledge (silver feather), the firefly shows the way up
ledge(63, 64, 12); ledge(66, 69, 9);        // B: a step, then the high ledge (gold feather)
ledge(91, 93, 13);                          // C: the ledge in the pit, a spider over it
ground(119, 124, 10); ground(125, 131, 5);  // C: the spiders' climb, the rock wall's two steps (a trunk, then a vine)
ledge(133, 134, 8); ledge(136, 137, 11);    // C: down its far side over the pit
// F: the hill over the lake, in steps of two tiles each way.
ground(291, 293, 13); ground(294, 296, 11); ground(297, 304, 9); ground(305, 306, 11); ground(307, 307, 13);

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
// The spiders' climb (2026-12-12): each spider drops down the climb under it (the meow sends it back up first).
glow(115);
rect('trunk', px(117), floorY(10), T, 5 * T, 'trunk');
spider(117.5, 5);
feather(121.5, 8.5);
rect('vine', px(124), floorY(5), T, 5 * T, 'vine');
spider(124.5, 1);
glow(127, 5); glow(130, 5);
feather(128.5, 3.5, 5);
feather(133.5, 7.5); feather(136.5, 10.5);
checkpoint(144);

// D — the toad of the scene, the dark stretch, the light back.
glow(146);
cue(151, 'toad-lick');                      // the toad ahead licks at once: the firefly stunned, dark until …
toad(154);
feather(156.5, 13.5); feather(157.5, 13.5);
feather(160, 12, 5);
hedgehog(164, 169);
cue(174, 'firefly-wake');                   // … here, past the dark stretch
feather(174.5, 13.5);
glow(176);

// The mushroom path (2026-12-12): stones (their moonlit rims show) and crumbling planks (dark: only light shows them)
// over a pit; standing by the start sends the firefly along the way, kindling the stones' mushrooms and showing the planks.
checkpoint(178);
glow(180);
path(px(181), floorY(13), [[0, 0], [88, -40], [152, -16], [200, -40], [256, -72], [328, -24], [376, -40], [424, -56], [480, 8]]);
glow(185, 12);
rect('crumble', px(189), floorY(13), 2 * T, T, 'crumble');
rect('crumble', px(192), floorY(12), 2 * T, T, 'crumble');
feather(193, 10.5);
glow(196, 11);
feather(196.5, 9.5, 5);
rect('crumble', px(199), floorY(13), 2 * T, T, 'crumble');
rect('crumble', px(202), floorY(12), 2 * T, T, 'crumble');
feather(203, 10.5);
glow(206, 12);
glow(213);
checkpoint(214);

// E — moths and the marsh.
glow(216);
point('moths', 3496, 176);
rect('crumble', px(222), floorY(13), 2 * T, T, 'crumble');
rect('crumble', px(225), floorY(12), 2 * T, T, 'crumble');
feather(223, 11.5);
feather(226, 9.5, 10);
glow(229);
feather(230.5, 13.5); feather(231.5, 13.5);
toad(232);
glow(235);
path(3776, 208, [[0, 0], [24, -12], [48, -10]]);
point('hollow', mid(238), floorY());
point('treasure', mid(238), floorY() - 34);
path(3856, 208, [[0, 0], [72, -20], [128, -8]]);
rect('platform', px(242), floorY(13), 6 * T, T, 'platform', { tiles: 2 });
feather(245, 11, 5);

// The toads' pond (2026-12-12): a raft to the stump, a raft on to the far bank (the rafts' paths differ in length, so they
// meet at the stump at different times); a toad on the stump and one on the far bank douse the firefly (meow or claw
// them first), and the moths over the second raft dim it.
checkpoint(249);
glow(251);
rect('platform', px(253), floorY(13), 11 * T, T, 'platform', { tiles: 3 });
feather(258, 11.5);
point('toad', mid(264), floorY(13));
glow(265, 13);
rect('platform', px(266), floorY(13), 14 * T, T, 'platform', { tiles: 3 });
point('moths', px(272) + T / 2, 176);
feather(272.5, 11.5, 5);
toad(281);
glow(283);
checkpoint(286);

// F — up the hill over the lake; the swarm; the shore and the boat.
glow(288);
path(4632, 208, [[0, 0], [56, -40], [104, -72], [160, -88]]);
feather(292, 11.5);
spider(295.5, 5);
feather(295.5, 9.5);
glow(298, 9);
scene(299, 'swarm-lake', 5);
place('hilltop', 4840, floorY(9));
feather(300.5, 7.5, 10);
feather(303.5, 7.5);
point('swarm', 5040, 120);
scene(308, 'boat-bird');
place('shore', 4936);
rect('goal', 4976, 192, 48, 48, 'goal');
point('bird', 4986, 230, 'bird-boat', { arrives: true });
place('lantern', 5016, 211);

// The mushroom path's hollow tree (2026-12-12): last, so its fish is night:1 and the marsh's keeps night:0.
point('hollow', mid(211), floorY());
point('treasure', mid(211), floorY() - 34);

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
