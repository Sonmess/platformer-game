// Promo pictures (2026-12-21): 16:9 stills of every level, three variants each to choose from, the cat in a different
// skin (M18 rewards) per level; the rainbow cat jumping in the dawn, its trail behind it. 1920 × 1080: the game's
// 480 × 270 canvas scaled ×4 (nearest neighbour, crisp pixels), no HUD.
// Run with the dev server up (`npm run dev`; another port: `PORT=8082 node ...`) and ffmpeg on the PATH:
//   node tools/promo-stills.mjs                      → capture every still, then render them
//   node tools/promo-stills.mjs capture forest-2     → capture these again (all whose name starts so), then render them
//   node tools/promo-stills.mjs render               → only render: each still's `pick` frame ×4 → tools/out/promo/stills/
//   node tools/promo-stills.mjs keep                 → the chosen variants → promo/shots/level-<n>-<level>.png
//   node tools/promo-stills.mjs crop                 → 4:5 cuts of those (1080 × 1350) → promo/shots/instagram/
//   node tools/promo-stills.mjs survey forest cave   → a run through each section of these levels, as contact sheets
// Capturing goes as in the trailer (tools/promo-video.mjs `capture`): the level started at a section, the moment
// prepared, then the game stepped by hand at 60 Hz, a PNG per step; `secs` of them are kept, every sheet labels them, and
// `pick` (default: the last) is the one rendered. `keep` copies the chosen variants (CHOSEN) to promo/shots/.
import { mkdirSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { capture, ffmpeg } from './promo-video.mjs';

const FPS = 60;
const OUT = 'tools/out/promo/stills';
const FONT = 'public/assets/fonts/PixelifySans.ttf';
/** How many dev sections (`&at=`) each level has: its checkpoints + 1. */
const SECTIONS = { forest: 7, cave: 7, bear: 4, dusk: 4, night: 8, river: 5, hill: 5, sled: 7, dawn: 5 };

/** A skin per level (all six used; the rainbow last, at dawn). */
const SKIN = { forest: 'grey', cave: 'ginger', bear: 'siamese', dusk: 'brown', night: 'grey', river: 'tuxedo', hill: 'ginger', sled: 'tuxedo', dawn: 'rainbow' };
const run = [[0, 'hold', ['right']]];

/**
 * The stills: `name` = <level>-<variant>; the rest as a trailer shot (`url`, `prep`, `inputs`, `xInputs`, `bot`), `secs`
 * = how long to step, `pick` = the frame rendered.
 */
const jump = (ms, hold = 400) => [ms, 'press', ['jump'], hold];
const still = (name, at, rest = {}) => ({ name, skin: SKIN[name.split('-')[0]], url: `/?play=${name.split('-')[0]}&at=${at}`, secs: 2.5, bot: true, inputs: run, prep: { settleMs: 300 }, ...rest });
const STILLS = [
    // The forest: the claws at a scared hedgehog by the spikes and the yarn ball · the bridge and a crow · the owl on its
    // tree by the way out.
    still('forest-1', 'C', { pick: 58 }),
    still('forest-2', 'E', { pick: 15 }),
    still('forest-3', 'G', { pick: 60 }),
    // The cave: bats swooping · the stalactite hall (from col 127.5, stopping short of its pit) · a jump over a snake.
    still('cave-1', 'C', { pick: 70 }),
    still('cave-2', 'D', { pick: 140, secs: 3, stopAtX: 2380, prep: { teleport: [2040, 200], settleMs: 300 } }),
    still('cave-3', 'F', { pick: 75 }),
    // The bear's run: pebbles, a crack, the bats.
    still('bear-1', 'B', { pick: 30, inputs: [] }),
    still('bear-2', 'C', { pick: 60, inputs: [] }),
    still('bear-3', 'D', { pick: 5, inputs: [] }),
    // The dusk forest: out of the cave under the moon · spiders under the ledges · a hedgehog and spiders.
    still('dusk-1', 'A', { pick: 15 }),
    still('dusk-2', 'C', { pick: 60 }),
    still('dusk-3', 'D', { pick: 75 }),
    // The night: the web and the firefly · the fireflies' swarm coming over the lake (scene `swarm-lake`, col 299, played)
    // · the hill after it, the dark lifted (the scene skipped).
    still('night-1', 'A', { pick: 30 }),
    still('night-2', 'H', { pick: 180, secs: 6, inputs: [], bot: false, prep: { teleport: [297 * 16, 120], hold: ['right'], until: 's.cutscene !== null' } }),
    still('night-3', 'H', { pick: 60, secs: 2.5, inputs: [], bot: false, prep: { teleport: [297 * 16, 120], hold: ['right'], skipScene: true, until: 's.nightStrength < 0.2' } }),
    // The river: a log across · a fox on the bank and rocks · the whirlpool.
    still('river-1', 'B', { pick: 75, inputs: [] }),
    still('river-2', 'D', { pick: 105, inputs: [] }),
    still('river-3', 'E', { pick: 75, inputs: [] }),
    // Up the hill: the big spruce under the moon · crows · the thorny pit.
    still('hill-1', 'A', { pick: 120 }),
    still('hill-2', 'B', { pick: 30 }),
    still('hill-3', 'C', { pick: 75 }),
    // The sled: the top of the slope with its sign · the kicker of fork 1 into the snowdrift (as in the trailer) · where
    // the snow gives way to rock, the mountains behind.
    still('sled-1', 'A', { pick: 120 }),
    still('sled-2', 'C', { pick: 100, secs: 2.2, inputs: run, xInputs: [[284.5 * 16, 'press', ['jump'], 350]], prep: { hold: ['right'], until: 's.player.x > 4330' } }),
    still('sled-3', 'D', { pick: 80 }),
    // The dawn, the rainbow cat: down the crates (its trail arcs) · a jump at sunrise · running at sunrise (the owl's
    // tree ahead).
    still('dawn-1', 'B', { pick: 115 }),
    still('dawn-2', 'D', { pick: 50, secs: 2, inputs: [...run, jump(700)] }),
    still('dawn-3', 'E', { pick: 40, secs: 1.6, inputs: [...run, jump(900)] })
];

/** The variants chosen (2026-12-21), in level order → promo/shots/level-<n>-<level>.png (`keep`). */
const CHOSEN = ['forest-2', 'cave-2', 'bear-3', 'dusk-1', 'night-1', 'river-2', 'hill-2', 'sled-2', 'dawn-1'];

/** The 4:5 crops for Instagram (`crop`): the left edge of each picture's 216 × 270 cut, game px (0–264), in level order. */
const CROP = { W: 216, H: 270, SCALE: 5, X: { forest: 108, cave: 108, bear: 128, dusk: 76, night: 40, river: 66, hill: 128, sled: 74, dawn: 90 } };

const dirOf = s => `${OUT}/frames/${s.name}`;
const framesOf = s => Math.round(s.secs * FPS);
const levelOf = s => s.name.split('-')[0];

/** Every `every`-th frame of a still in a grid, each with its number (for `pick`). */
function sheet (s, every = 15)
{
    const file = `${OUT}/sheet-${s.name}.png`, n = Math.ceil(framesOf(s) / every);
    ffmpeg(['-framerate', String(FPS), '-i', `${dirOf(s)}/%04d.png`, '-vf',
        `drawtext=fontfile=${FONT}:text='%{frame_num}':fontsize=20:fontcolor=yellow:borderw=2:bordercolor=black:x=6:y=4,` +
        `select='not(mod(n\\,${every}))',tile=4x${Math.ceil(n / 4)}:padding=4:color=white`, '-frames:v', '1', '-update', '1', file]);
    console.log(file);
}

/** A still's picked frame ×4 → OUT/<name>.png. */
function render (s)
{
    const frames = existsSync(dirOf(s)) ? readdirSync(dirOf(s)).filter(f => f.endsWith('.png')).sort() : [];
    if (!frames.length) throw new Error(`still "${s.name}": not captured`);
    const pick = s.pick ?? frames.length - 1;
    const file = `${OUT}/${s.name}.png`;
    ffmpeg(['-i', `${dirOf(s)}/${frames[pick]}`, '-vf', 'scale=1920:1080:flags=neighbor', file]);
    console.log(`${file} (frame ${pick})`);
}

/** All rendered stills of a level side by side (variants 1–3), small, to choose from. */
function overview (level)
{
    const files = STILLS.filter(s => levelOf(s) === level).map(s => `${OUT}/${s.name}.png`).filter(existsSync);
    if (!files.length) return;
    const file = `${OUT}/overview-${level}.png`;
    ffmpeg([...files.flatMap(f => ['-i', f]), '-filter_complex',
        files.map((_, i) => `[${i}:v]scale=640:360:flags=area,drawtext=fontfile=${FONT}:text='${i + 1}':fontsize=40:fontcolor=yellow:borderw=3:bordercolor=black:x=14:y=8[v${i}]`).join(';') +
        `;${files.map((_, i) => `[v${i}]`).join('')}${files.length > 1 ? `hstack=inputs=${files.length}` : 'null'}`, '-frames:v', '1', '-update', '1', file]);
    console.log(file);
}

const [command = 'all', ...names] = process.argv.slice(2);
const chosen = STILLS.filter(s => !names.length || names.some(n => s.name.startsWith(n)));
mkdirSync(OUT, { recursive: true });
if (command === 'all' || command === 'capture') {
    await capture(chosen, dirOf, framesOf);
    for (const s of chosen) { sheet(s); render(s); }
    for (const level of new Set(chosen.map(levelOf))) overview(level);
}
else if (command === 'render') {
    for (const s of chosen) render(s);
    for (const level of new Set(chosen.map(levelOf))) overview(level);
}
else if (command === 'sheet') for (const s of chosen) sheet(s);
else if (command === 'keep') {
    mkdirSync('promo/shots', { recursive: true });
    CHOSEN.forEach((name, i) => {
        const file = `promo/shots/level-${i + 1}-${name.split('-')[0]}.png`;
        copyFileSync(`${OUT}/${name}.png`, file);
        console.log(file);
    });
}
else if (command === 'crop') {
    // From the kept pictures (×4) back to game pixels, cut, then ×5: 1080 × 1350, every pixel still a clean square.
    mkdirSync('promo/shots/instagram', { recursive: true });
    CHOSEN.forEach((name, i) => {
        const level = name.split('-')[0], file = `level-${i + 1}-${level}.png`;
        ffmpeg(['-i', `promo/shots/${file}`, '-vf', `scale=480:270:flags=neighbor,crop=${CROP.W}:${CROP.H}:${CROP.X[level]}:0,scale=${CROP.W * CROP.SCALE}:${CROP.H * CROP.SCALE}:flags=neighbor`,
            '-frames:v', '1', '-update', '1', `promo/shots/instagram/${file}`]);
        console.log(`promo/shots/instagram/${file}`);
    });
}
else if (command === 'survey') {
    // A run right from each section's checkpoint (the guard on), 3 s; a section the level lacks starts at its start.
    const shots = names.flatMap(level => [...'ABCDEFGH'].slice(0, SECTIONS[level]).map(at => ({ name: `survey-${level}-${at}`, skin: SKIN[level], url: `/?play=${level}&at=${at}`,
        secs: 2.5, bot: true, prep: { settleMs: 300 }, inputs: level === 'river' ? [] : run })));
    await capture(shots, dirOf, framesOf);
    for (const s of shots) sheet(s, 30);
}
else throw new Error(`unknown command "${command}" (all, capture, render, sheet, keep, crop, survey)`);
