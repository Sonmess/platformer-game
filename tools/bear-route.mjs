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
const SLIDE_U = 6500, COLLAPSE_U = 13300;     // 2026-12-18: sections 1–2 shortened by 2700 u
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

const LENGTH = 21300;        // u: ~1:47 (2026-12-18, was 24000: sections 1–2 shortened)

// ── 1. Boulders (0–4500, shortened 2026-12-18): one in the way, then pairs with a lane between, a slalom ─────────────
boulder(800, 0);              trail(4, 680, 800, -20, -60);
boulder(1150, -55);           trail(3, 1080, 1180, 0, 30);
boulder(1500, 55);            trail(3, 1430, 1530, 0, -30);
boulder(1900, -65, 65);       trail(3, 1820, 1880, 0); add({ type: 'feather', x: 0, z: 1900, value: 1 });
boulder(2300, 0);
boulder(2600, -70, 30);       trail(3, 2510, 2600, -20);
boulder(2950, -40);           trail(2, 2910, 2950, 40);
boulder(3200, 40);            trail(2, 3160, 3200, -40);
boulder(3450, -40);           trail(2, 3410, 3450, 40);
boulder(3700, 40);            trail(2, 3660, 3700, -40);
boulder(4050, -65, 65);       add({ type: 'feather', x: 0, z: 4050, value: 5 });
checkpoint(4500);

// ── 2. Pebbles and roots (4500–9300, shortened 2026-12-18): round them or jump; roots across the tunnel must be jumped ─
// After the chute the first root with bats on it (meow, then jump); at the end three roots in a row.
pebbles(4850, -60, 110);      trail(3, 4780, 4880, 60);
pebbles(5200, 60, 110);       trail(3, 5130, 5230, -60);
root(5550);                   high(5550, 0, 1, 3);
pebbles(5950, 0, 240);        high(5950, 0, 1, 1);
root(6350, -55, 130); pebbles(6350, 70, 100);
// The chute (SLIDE_U, about 380 u long): nothing in it but a trail of feathers down it.
trail(8, 6540, 6840, 0, -50);
batRoot(7150);                high(7150, -40, 1, 2);
pebbles(7400, 0, 240);
boulder(7850, -65, 65); root(7850, 0, 60);  high(7850, 0, 1);
pebbles(8250, -45, 150);      trail(3, 8180, 8280, 85);
batRoot(8550);
// The root run (2026-12-18): three roots across the tunnel ~0.6 s apart (120 u; a hop is ~100 u), a taste of the crack
// run at the end of section 3.
root(8800);
root(8920);                   high(8920, 0, 1, 3);
root(9040);
checkpoint(9300);

// ── 3. Cracks (9300–15300): across the tunnel, jump them; the yarn ball off the line; the crack run at the end ───────
crack(9750);                 high(9750, 0, 1, 3);
add({ type: 'yarn', x: -70, z: 10150 });     trail(2, 10080, 10120, -50);
crack(10500);
boulder(10850, 0); crack(11100);           trail(3, 10780, 10860, 70);
pebbles(11450, -60, 110); crack(11750);    high(11750, 30, 1, 2);
crack(12150);
crack(12450);                 high(12450, 0, 10);
boulder(12850, -60, 60); crack(13050);     trail(2, 12800, 12860, 0);
// The cave-in at COLLAPSE_U: a moment's room after it.
batRoot(13550);
// The crack run (2026-12-18, tightened the same day): the section's climax, ten jumps in a row while the run speeds up
// after the cave-in, all across the whole tunnel (no way round), 115–130 u apart (~0.6 s; a hop is ~100 u): a rhythm
// to keep, and a late take-off leaves next to no time for the next one (a jump pressed in the air is lost). Each takes
// off in a window of ~0.35 s. Feathers over three of them.
crack(13900);                 high(13900, 0, 1);
crack(14030);
crack(14150);
root(14275);                  high(14275, 0, 1);
crack(14395);
crack(14525);                 add({ type: 'feather', x: -70, z: 14495, value: 10 });     // gold in the left lane just before it (2026-12-24, z 16915)
crack(14640);
pebbles(14760, 0, 240);       high(14760, 0, 1);
crack(14885);
crack(15005);
checkpoint(15300);

// ── 4. Stalactites (15300–17300), then everything together (17300–20800); the last 500 px clear before the chasm ──────
// Stalactites doubled (2026-12-18, 22): singles, then pairs with one lane left between or beside them.
stalactite(15700, 0);         trail(3, 15630, 15710, -60);
stalactite(15950, -55);       trail(2, 15900, 15950, 30);
stalactite(16150, 55);        trail(2, 16100, 16150, -30);
stalactite(16350, -70); stalactite(16350, 10);   trail(2, 16300, 16350, 70);
stalactite(16600, 70); stalactite(16600, -10);   trail(2, 16550, 16600, -70);
stalactite(16850, 0);         trail(3, 16780, 16860, 60);
stalactite(17050, -60); stalactite(17050, 60);   trail(3, 16980, 17060, 0);
stalactite(17250, -25);
stalactite(17400, 40);
crack(17650);                 high(17650, 0, 1, 2);
stalactite(17850, -55);       trail(2, 17800, 17850, 20);
stalactite(18050, 45);
boulder(18350, -60, 60);      trail(2, 18300, 18350, 0);
stalactite(18600, 30);
stalactite(18750, -40);
batRoot(18950);               high(18950, -30, 5);
stalactite(19200, -40);
stalactite(19350, 50);
crack(19550);
stalactite(19750, -30);
boulder(19900, -60); pebbles(19900, 60, 100);   trail(2, 19840, 19900, 0);
stalactite(20200, 0);
stalactite(20400, -50); stalactite(20400, 50);
crack(20550);                 high(20550, 0, 1, 3);

const sorted = things.sort((a, b) => a.z - b.z).map(t => ({ ...t, z: zOf(t.z) }));
const points = sorted.filter(t => t.type === 'feather').reduce((s, t) => s + t.value, 0);
const lines = sorted.map(t => JSON.stringify(t));
const length = zOf(LENGTH), descent = { slide: zOf(SLIDE_U), collapse: Math.round(collapseZ) };
writeFileSync(new URL('../src/levels/bear.json', import.meta.url), `{"length":${length},"descent":${JSON.stringify(descent)},"things":[\n${lines.join(',\n')}\n]}\n`);
console.log(`bear.json: ${length} px, chute at ${descent.slide}, cave-in at ${descent.collapse}; ${sorted.length} things, ${sorted.filter(t => t.type === 'feather').length} feathers = ${points} points`);
