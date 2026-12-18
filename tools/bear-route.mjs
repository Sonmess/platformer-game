// The route of level 3 "Útek pred medveďom" (M13 step 11): writes src/levels/bear.json, which is the source of truth (this
// script is how it was laid out; edit either, but rerunning this overwrites hand edits). Run: node tools/bear-route.mjs
//
// About two minutes at 200 px/s (24000 px), three checkpoints, the obstacles coming one kind at a time and then all
// together: boulders (go round) → pebbles and roots (jump or go round) → cracks (jump) → stalactites (step aside) →
// everything. Feathers (~75 points) show the way round and float over what has to be jumped; one yarn ball.
// Positions: x across (0 = the middle, the tunnel is 240 wide, the cat 18), z along. A hop carries the cat ~100 px; keep
// things that must be jumped at least ~160 px apart, and give the cat ~1 s to steer between lanes.
//
// Deeper and faster (M13 step 12): after the first third the floor breaks into a chute (SLIDE_U), after the second the
// ceiling caves in (COLLAPSE_U), and from each the cat runs faster (src/core/descent.ts). Everything below is written in
// "u" = px at the base speed (200 px/s, so u / 200 = seconds into the run) and turned into real px along the tunnel by
// zOf(), which runs the same speed profile: the gaps between obstacles stay the same in time, the level stays ~2 minutes
// and gets longer in px. Keep the chute (SLIDE_U .. its bottom) free of obstacles.
import { writeFileSync } from 'node:fs';

// ── The speed profile: a copy of CHASE.DESCENT (src/config/constants.ts) and speedAt() (src/core/descent.ts) ─────────
const BASE = 200, SLIDE = { LENGTH_PX: 560, DROP_PX: 150, PEAK: 380 }, RUNOUT_PX = 900, MID = 250, RAMP_PX = 1200, FAST = 300;
const SLIDE_U = 8000, COLLAPSE_U = 16000;
const ease = (t) => { const u = Math.min(Math.max(t, 0), 1); return u * u * (3 - 2 * u); };
let collapseZ = Infinity;
const speedAt = (z) => {
    if (z < SLIDE_U) return BASE;
    const bottom = SLIDE_U + SLIDE.LENGTH_PX;
    if (z < bottom) return Math.sqrt(BASE * BASE + (SLIDE.PEAK ** 2 - BASE * BASE) * ease((z - SLIDE_U) / SLIDE.LENGTH_PX));
    if (z < collapseZ) return SLIDE.PEAK + (MID - SLIDE.PEAK) * ease((z - bottom) / RUNOUT_PX);
    return MID + (FAST - MID) * ease((z - collapseZ) / RAMP_PX);
};
/** zs[u] = real px along the tunnel after u px of the base speed's time (one step per u). */
const zs = [0];
for (let u = 1; u <= 30000; u++) {
    const z = zs[u - 1], v = speedAt(z + speedAt(z) / BASE / 2);
    zs.push(z + v / BASE);
    if (u === COLLAPSE_U) collapseZ = zs[u];
}
const zOf = (u) => { const i = Math.floor(u), f = u - i; return Math.round(zs[i] + (zs[i + 1] - zs[i]) * f); };

/** Trails and floating rows are drawn at full length below and thinned to this share (the points stay ~75). */
const SHARE = 0.5;
const things = [];
const add = (t) => things.push(t);
const boulder = (z, ...xs) => xs.forEach(x => add({ type: 'boulder', x, z }));
const pebbles = (z, x, width) => add({ type: 'pebbles', x, z, width });
/** Roots take turns between the two looks (CHASE.ART.ROOT: gnarled arches, a mossy root with glowing mushrooms). */
let roots = 0;
const root = (z, x = 0, width = 240, look = ['arches', 'moss'][roots++ % 2]) => add({ type: 'root', x, z, width, look });
/** A root with bats sitting on it (2026-12-18, CHASE.ROOT_BATS): too tall to jump until a meow sends them off. */
const batRoot = (z, x = 0, width = 240) => { root(z, x, width); things[things.length - 1].bats = true; };
const crack = (z) => add({ type: 'crack', z });
const stalactite = (z, x) => add({ type: 'stalactite', x, z });
const checkpoint = (z) => add({ type: 'checkpoint', z });
/** A trail of feathers from z0 to z1 (`n` of them) along x0 → x1. */
const trail = (count, z0, z1, x0, x1 = x0, value = 1) => {
    const n = Math.max(1, Math.round(count * SHARE));
    for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : i / (n - 1);
        add({ type: 'feather', x: Math.round(x0 + (x1 - x0) * t), z: Math.round(z0 + (z1 - z0) * t), value });
    }
};
/** Feathers floating over something to jump (only a jump reaches them). */
const high = (z, x = 0, value = 1, count = 1, step = 20) => {
    const n = Math.max(1, Math.round(count * SHARE));
    for (let i = 0; i < n; i++) add({ type: 'feather', x, z: z + (i - (n - 1) / 2) * step, value, h: 20 });
};

const LENGTH = 24000;        // u: 2 minutes

// ── 1. Boulders (0–6000): one in the way, then pairs with a lane between, a slalom ───────────────────────────────────
boulder(800, 0);              trail(4, 680, 800, -20, -60);
boulder(1150, -55);           trail(3, 1080, 1180, 0, 30);
boulder(1500, 55);            trail(3, 1430, 1530, 0, -30);
boulder(1900, -65, 65);       trail(3, 1820, 1880, 0); add({ type: 'feather', x: 0, z: 1900, value: 1 });
boulder(2350, 0);
boulder(2650, -70, 30);       trail(3, 2560, 2650, -20);
boulder(3000, -40);           trail(2, 2960, 3000, 40);
boulder(3250, 40);            trail(2, 3210, 3250, -40);
boulder(3500, -40);           trail(2, 3460, 3500, 40);
boulder(3750, 40);            trail(2, 3710, 3750, -40);
boulder(4150, -45, 75);       trail(3, 4080, 4150, -90);
boulder(4500, 0);
boulder(4750, -70, 70);       trail(3, 4690, 4750, 0);
boulder(5100, 35);
boulder(5350, -35);
boulder(5650, -65, 65);       add({ type: 'feather', x: 0, z: 5650, value: 5 });
checkpoint(6000);

// ── 2. Pebbles and roots (6000–12000): round them or jump; roots across the whole tunnel must be jumped ───────────────
// After the chute the first root with bats on it (meow, then jump); one more, then a plain root right after it.
pebbles(6350, -60, 110);      trail(3, 6280, 6380, 60);
pebbles(6700, 60, 110);       trail(3, 6630, 6730, -60);
root(7050);                   high(7050, 0, 1, 3);
pebbles(7450, 0, 240);        high(7450, 0, 1, 1);
root(7850, -55, 130); pebbles(7850, 70, 100);
// The chute (SLIDE_U, about 380 u long): nothing in it but a trail of feathers down it.
trail(8, 8040, 8340, 0, -50);
batRoot(8650);                high(8650, -40, 1, 2);
pebbles(8900, 0, 240);
boulder(9350, -65, 65); root(9350, 0, 60);  high(9350, 0, 1);
pebbles(9800, -45, 150);      trail(3, 9730, 9830, 85);
batRoot(10200);
root(10450);                  high(10450, 40, 1, 2);
boulder(10900, -40, 75); pebbles(10900, -90, 40);   trail(2, 10850, 10900, 20);
pebbles(11300, 0, 240);
batRoot(11650);               high(11650, 0, 1, 3);
checkpoint(12000);

// ── 3. Cracks (12000–18000): across the tunnel, jump them; the yarn ball off the line ─────────────────────────────────
crack(12450);                 high(12450, 0, 1, 3);
add({ type: 'yarn', x: -70, z: 12850 });     trail(2, 12780, 12820, -50);
crack(13200);
boulder(13550, 0); crack(13800);           trail(3, 13480, 13560, 70);
pebbles(14150, -60, 110); crack(14450);    high(14450, 30, 1, 2);
crack(14850);
crack(15150);                 high(15150, 0, 10);
boulder(15550, -60, 60); crack(15750);     trail(2, 15500, 15560, 0);
// The cave-in at COLLAPSE_U: a moment's room after it.
batRoot(16250); crack(16550);                 high(16550, 0, 1, 2);
boulder(16850, -50); crack(17050); pebbles(17350, 0, 240);   trail(3, 16780, 16860, 40);
checkpoint(18000);

// ── 4. Stalactites (18000–20000), then everything together (20000–23500); the last 500 px clear before the chasm ──────
stalactite(18450, 0);         trail(3, 18380, 18460, -60);
stalactite(18850, -50);       trail(2, 18800, 18850, 30);
stalactite(19250, 50);        trail(2, 19200, 19250, -30);
stalactite(19600, 0);         trail(3, 19530, 19610, 60);
stalactite(19950, -60); stalactite(20000, 60);   trail(3, 19900, 20000, 0);
crack(20350);                 high(20350, 0, 1, 2);
stalactite(20700, 0);         trail(2, 20650, 20700, -55);
boulder(21050, -60, 60);      trail(2, 21000, 21050, 0);
stalactite(21300, 30);
batRoot(21650);               high(21650, -30, 5);
stalactite(21950, -40);
crack(22250);
boulder(22600, -60); pebbles(22600, 60, 100);   trail(2, 22540, 22600, 0);
stalactite(22900, 0);
crack(23250);                 high(23250, 0, 1, 3);

const sorted = things.sort((a, b) => a.z - b.z).map(t => ({ ...t, z: zOf(t.z) }));
const points = sorted.filter(t => t.type === 'feather').reduce((s, t) => s + t.value, 0);
const lines = sorted.map(t => JSON.stringify(t));
const length = zOf(LENGTH), descent = { slide: zOf(SLIDE_U), collapse: Math.round(collapseZ) };
writeFileSync(new URL('../src/levels/bear.json', import.meta.url), `{"length":${length},"descent":${JSON.stringify(descent)},"things":[\n${lines.join(',\n')}\n]}\n`);
console.log(`bear.json: ${length} px, chute at ${descent.slide}, cave-in at ${descent.collapse}; ${sorted.length} things, ${sorted.filter(t => t.type === 'feather').length} feathers = ${points} points`);
