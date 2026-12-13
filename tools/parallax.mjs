// Project-owned parallax backgrounds, drawn procedurally. Run: `node tools/parallax.mjs` → PNG layers in
// public/assets/own/parallax/. Every layer repeats seamlessly sideways (shapes wrap around the width) and is as tall as a
// level (272 px), pinned to the top of the screen. Cave, far to near: the cave wall, distant stalactites and
// stalagmites, big columns, hanging roots. Dusk forest: the sky behind the tinted forest layers. Deep woods at night: trunk after trunk under the canopy. Up the hill: the sky from night to first light over far
// ridges, the valley with the river and mist, pines on the slopes, rocks and heather close by. Deterministic: the same script always writes the same files.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const H = 272;

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

function canvas (w)
{
    const data = Buffer.alloc(w * H * 4);
    /** Paints a pixel (x wraps around the width, so shapes cross the seam), blending by alpha. */
    const put = (x, y, hex, alpha = 1) => {
        if (y < 0 || y >= H) return;
        const xi = ((Math.round(x) % w) + w) % w, i = (Math.round(y) * w + xi) * 4;
        const [r, g, b] = rgb(hex);
        const a0 = data[i + 3] / 255, a = alpha + a0 * (1 - alpha);
        if (a === 0) return;
        data[i] = Math.round((r * alpha + data[i] * a0 * (1 - alpha)) / a);
        data[i + 1] = Math.round((g * alpha + data[i + 1] * a0 * (1 - alpha)) / a);
        data[i + 2] = Math.round((b * alpha + data[i + 2] * a0 * (1 - alpha)) / a);
        data[i + 3] = Math.round(a * 255);
    };
    return { w, data, put };
}

/** Smooth value noise in [0, 1) that repeats every `w` px sideways (cells must divide the width). */
function noise (x, y, cell, seed, w)
{
    const cols = Math.round(w / cell);
    const gx = x / cell, gy = y / cell;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const v = (ix, iy) => hash(((ix % cols) + cols) % cols, iy, seed);
    const s = t => t * t * (3 - 2 * t);
    const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * s(fx);
    const bottom = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * s(fx);
    return top + (bottom - top) * s(fy);
}

/** A hanging (from the top) or standing (from the bottom) spike: base width, length, lit edge on the left. */
function spike ({ put }, x, width, length, fromTop, fill, rim, seed)
{
    for (let k = 0; k < length; k++) {
        const t = k / length;
        const half = Math.max(0.5, (width / 2) * Math.pow(1 - t, 0.8) + (hash(k, seed) - 0.5) * 1.5);
        const y = fromTop ? k : H - 1 - k;
        for (let dx = -Math.floor(half); dx <= Math.floor(half); dx++) put(x + dx, y, dx === -Math.floor(half) ? rim : fill);
    }
}

/** A soft glow (dithered rings, so it stays pixel art) around a crystal cluster. */
function glow ({ put }, cx, cy, radius, hex, strength)
{
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
        const d = Math.hypot(x, y) / radius;
        if (d > 1) continue;
        const a = strength * (1 - d) * (1 - d);
        if ((x + y) % 2 === 0 || d < 0.45) put(cx + x, cy + y, hex, a);
    }
}

function crystals (c, cx, cy, colours, seed)
{
    const [dark, mid, light] = colours;
    for (let i = 0; i < 4; i++) {
        const h = 3 + Math.floor(hash(i, seed) * 6), x = cx - 5 + i * 3 + Math.floor(hash(i, seed, 2) * 2);
        for (let k = 0; k < h; k++) {
            const w = k < h - 2 ? 1 : 0;
            for (let dx = -w; dx <= w; dx++) c.put(x + dx, cy - k, k === h - 1 ? light : dx < 0 ? light : dx > 0 ? dark : mid);
        }
    }
}

// ── Layers ───────────────────────────────────────────────────────────────────────────────────
const PURPLE = ['#4b3191', '#8a6ad8', '#d6c4ff'];
const TEAL = ['#1f6f80', '#3fb7c9', '#c8f6ff'];

/** The cave wall far behind: dark, lumpy rock with a few faintly glowing crystal clusters. */
function back ()
{
    const c = canvas(480);
    const shades = ['#0e0c16', '#13101e', '#181427', '#1d1830'];
    for (let y = 0; y < H; y++) for (let x = 0; x < c.w; x++) {
        const depth = 1 - Math.abs(y - H * 0.55) / (H * 0.55);             // a little lighter around the middle
        const n = noise(x, y, 48, 1, c.w) * 0.55 + noise(x, y, 16, 2, c.w) * 0.3 + depth * 0.3;
        c.put(x, y, shades[Math.min(shades.length - 1, Math.floor(n * shades.length * 0.85))]);
    }
    for (let i = 0; i < 5; i++) {                                           // faint cracks
        const x0 = Math.floor(hash(i, 7) * c.w), y0 = 40 + Math.floor(hash(i, 8) * 160);
        for (let k = 0, x = x0; k < 30; k++) { c.put(x, y0 + k, '#0b0a12'); if (hash(k, i, 9) < 0.3) x += hash(k, i) < 0.5 ? -1 : 1; }
    }
    for (const [x, y, col, s] of [[70, 150, PURPLE, 1], [210, 96, TEAL, 2], [330, 182, PURPLE, 3], [430, 120, TEAL, 4]]) {
        glow(c, x, y - 3, 16, col[1], 0.22);
        crystals(c, x, y, col, s);
    }
    return c;
}

/** Distant stalactites and stalagmites, slightly lighter than the wall. */
function far ()
{
    const c = canvas(512);
    const fill = '#1f1a33', rim = '#2a2445';
    for (let x = 0; x < c.w; x++) {                                         // a ragged ceiling and floor band
        const top = 10 + Math.round(noise(x, 0, 32, 11, c.w) * 14), bottom = 14 + Math.round(noise(x, 0, 32, 12, c.w) * 16);
        for (let y = 0; y < top; y++) c.put(x, y, fill);
        for (let y = H - bottom; y < H; y++) c.put(x, y, fill);
    }
    for (let i = 0; i < 9; i++) spike(c, i * 57 + hash(i, 13) * 30, 14 + hash(i, 14) * 22, 40 + hash(i, 15) * 70, true, fill, rim, i);
    for (let i = 0; i < 7; i++) spike(c, i * 73 + 20 + hash(i, 16) * 30, 18 + hash(i, 17) * 26, 40 + hash(i, 18) * 60, false, fill, rim, i + 50);
    return c;
}

/** Big columns where a stalactite met a stalagmite, one with crystals glowing on it. */
function mid ()
{
    const c = canvas(640);
    const fill = '#27223d', rim = '#3a3358';
    for (const [x, w, i] of [[110, 44, 0], [420, 34, 1]]) {
        spike(c, x, w + 30, 150, true, fill, rim, 70 + i);
        spike(c, x, w + 34, 160, false, fill, rim, 80 + i);
        for (let y = 0; y < H; y++) {                                        // the narrow waist joining them
            const half = Math.floor(w / 4 + Math.abs(Math.sin(y / 23 + i)) * 4);
            for (let dx = -half; dx <= half; dx++) c.put(x + dx, y, dx === -half ? rim : fill);
        }
    }
    for (let i = 0; i < 5; i++) spike(c, 230 + i * 90 + hash(i, 21) * 30, 20 + hash(i, 22) * 16, 30 + hash(i, 23) * 50, i % 2 === 0, fill, rim, 90 + i);
    glow(c, 132, 196, 18, PURPLE[1], 0.3);
    crystals(c, 132, 200, PURPLE, 9);
    glow(c, 404, 84, 14, TEAL[1], 0.28);
    crystals(c, 404, 88, TEAL, 10);
    return c;
}

/** Close by and dark: roots hanging through cracks in the ceiling, a few rocks on the floor. */
function near ()
{
    const c = canvas(704);
    const dark = '#0b0a11', rootlet = '#110f18';
    for (let i = 0; i < 6; i++) {
        let x = 40 + i * 115 + hash(i, 31) * 40;
        const length = 50 + hash(i, 32) * 110;
        for (let y = 0; y < length; y++) {
            x += Math.sin(y / (9 + i)) * 0.35;
            const thick = y < length * 0.6 ? 2 : 1;
            for (let t = 0; t < thick; t++) c.put(x + t, y, dark);
            if (hash(y, i, 33) < 0.06) for (let k = 1; k < 6; k++) c.put(x + (i % 2 ? k : -k), y + k, rootlet);
        }
    }
    for (let i = 0; i < 4; i++) spike(c, 90 + i * 170 + hash(i, 34) * 50, 30 + hash(i, 35) * 30, 14 + hash(i, 36) * 18, false, dark, '#15131d', 120 + i);
    return c;
}

// ── Dusk forest (level 3) ────────────────────────────────────────────────────────────────────
const mixHex = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/**
 * The sky at dusk, far behind the (tinted) forest layers: deep blue at the top through violet to a warm pink glow at the
 * horizon, stars, a crescent moon, and a far line of tree tops against the glow (like the forest's own back layer).
 * Opaque, as tall as a level. Banded colours (no smooth gradient), so it stays pixel art.
 */
function duskSky ()
{
    const c = canvas(480);
    const stops = [[0, '#141433'], [0.3, '#2a2457'], [0.52, '#4a3470'], [0.66, '#8a4f78'], [0.74, '#c4746e'], [0.8, '#de9a74']];
    const band = y => {
        const t = y / H;
        for (let i = 1; i < stops.length; i++) {
            if (t <= stops[i][0]) {
                const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
                return mixHex(c0, c1, Math.round(((t - t0) / (t1 - t0)) * 4) / 4);      // 4 steps between stops
            }
        }
        return stops[stops.length - 1][1];
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < c.w; x++) c.put(x, y, band(y));
    for (let i = 0; i < 70; i++) {                                                     // stars, fewer towards the glow
        const x = Math.floor(hash(i, 51) * c.w), y = Math.floor(Math.pow(hash(i, 52), 1.6) * 150);
        c.put(x, y, hash(i, 53) < 0.25 ? '#ffffff' : '#b9bfe8', hash(i, 54) < 0.5 ? 1 : 0.6);
    }
    // A crescent moon with a faint halo.
    const mx = 150, my = 108, r = 10;          // low enough to show between the canopy and the bushes
    for (let y = -r - 8; y <= r + 8; y++) for (let x = -r - 8; x <= r + 8; x++) {
        const d = Math.hypot(x, y);
        if (d <= r) {
            if (Math.hypot(x - r * 0.55, y - r * 0.25) < r * 0.85) continue;
            c.put(mx + x, my + y, d > r - 1.2 ? '#e4dcb0' : (x + y) % 5 === 0 ? '#f8f2d4' : '#f4ecc8');
        } else if (d <= r + 8 && (x + y) % 2 === 0) c.put(mx + x, my + y, '#cfd4ff', 0.22 * (1 - (d - r) / 8));
    }
    // Far tree tops against the glow, then the dark forest floor below them.
    for (let x = 0; x < c.w; x++) {
        const top = 150 + Math.round(noise(x, 0, 32, 61, c.w) * 18 + Math.abs(Math.sin(x / 7)) * 6);
        for (let y = top; y < H; y++) c.put(x, y, y < top + 2 ? '#4a3a6e' : '#2c2550');
    }
    return c;
}

// ── Dawn (level 5) ───────────────────────────────────────────────────────────────────────────
/** A banded sky from colour stops (t = 0 top … 1 bottom), 4 steps between stops, like the dusk sky. */
function bandedSky (c, stops)
{
    const band = y => {
        const t = y / H;
        for (let i = 1; i < stops.length; i++) {
            if (t <= stops[i][0]) {
                const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
                return mixHex(c0, c1, Math.round(((t - t0) / (t1 - t0)) * 4) / 4);
            }
        }
        return stops[stops.length - 1][1];
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < c.w; x++) c.put(x, y, band(y));
}

/** The far line of tree tops and the forest floor under it (as in the dusk sky). */
function treeline (c, crest, floor, seed)
{
    for (let x = 0; x < c.w; x++) {
        const top = 150 + Math.round(noise(x, 0, 32, seed, c.w) * 18 + Math.abs(Math.sin(x / 7)) * 6);
        for (let y = top; y < H; y++) c.put(x, y, y < top + 2 ? crest : floor);
    }
}

/**
 * Before dawn: still night-blue at the top, a cold lavender-teal paling at the horizon where the sun will come up,
 * the last stars fading, a thin old moon setting. The level starts under this sky.
 */
function dawnSkyNight ()
{
    const c = canvas(480);
    bandedSky(c, [[0, '#121a3a'], [0.3, '#1e2a52'], [0.5, '#34406c'], [0.64, '#58628c'], [0.74, '#8a8cb0'], [0.8, '#a8a8c4']]);
    for (let i = 0; i < 40; i++) {
        const x = Math.floor(hash(i, 81) * c.w), y = Math.floor(Math.pow(hash(i, 82), 2) * 120);
        c.put(x, y, '#c8d0f4', hash(i, 83) < 0.4 ? 0.9 : 0.45);
    }
    // A thin old moon low in the west (the left), about to set.
    const mx = 70, my = 120, r = 7;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d <= r && Math.hypot(x + r * 0.6, y) >= r * 0.9) c.put(mx + x, my + y, '#e8e2c8', 0.85);
    }
    treeline(c, '#3a4268', '#232a48', 61);
    return c;
}

/** Sunrise: pale blue overhead through peach to a gold glow at the horizon, a few pink-lit clouds. */
function dawnSkyDay ()
{
    const c = canvas(480);
    bandedSky(c, [[0, '#6a8ccc'], [0.28, '#94a8d8'], [0.46, '#d0b0c8'], [0.6, '#f0b8a0'], [0.7, '#f8cc8a'], [0.8, '#ffe0a0']]);
    // Long thin clouds lit pink from below.
    for (let k = 0; k < 6; k++) {
        const cx = Math.floor(hash(k, 91) * c.w), cy = 30 + Math.floor(hash(k, 92) * 80), len = 40 + Math.floor(hash(k, 93) * 60);
        for (let x = -len / 2; x < len / 2; x++) {
            const thick = Math.max(1, Math.round(3 * Math.cos(x / len * Math.PI)));
            for (let y = 0; y < thick; y++) c.put(cx + x, cy + y, y === thick - 1 ? '#f4a8a0' : '#fbe0d8', 0.85);
        }
    }
    treeline(c, '#8a5a5a', '#5a3e48', 61);
    return c;
}

/** The sun (48×48): a warm disc with a soft halo; placed and raised by the game as the level goes on. */
function dawnSun ()
{
    const S = 48, c = { w: S, data: Buffer.alloc(S * S * 4) };
    const put = (x, y, hex, alpha) => {
        if (x < 0 || y < 0 || x >= S || y >= S) return;
        const i = (y * S + x) * 4, [r, g, b] = rgb(hex), a0 = c.data[i + 3] / 255, a = alpha + a0 * (1 - alpha);
        c.data[i] = Math.round((r * alpha + c.data[i] * a0 * (1 - alpha)) / a);
        c.data[i + 1] = Math.round((g * alpha + c.data[i + 1] * a0 * (1 - alpha)) / a);
        c.data[i + 2] = Math.round((b * alpha + c.data[i + 2] * a0 * (1 - alpha)) / a);
        c.data[i + 3] = Math.round(a * 255);
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const d = Math.hypot(x - 23.5, y - 23.5);
        if (d <= 10) put(x, y, d > 8.8 ? '#ffd27a' : d > 6 ? '#ffe9a8' : '#fff6d8', 1);
        else if (d <= 23 && (x + y) % 2 === 0) put(x, y, '#ffe0a0', 0.35 * (1 - (d - 10) / 13));
    }
    return { ...c, h: S };
}

// ── The deep woods at night (level 5, M14) ────────────────────────────────────────────────────
// Under a canopy so dense the moon only gets through in thin shafts: trunk after trunk, far to near, each layer darker and
// bigger. The level itself lies under the dark (only lights show it); the title screen shows these layers as they are.

/** A tree trunk from the top of the layer to `foot`: swaying a little, bark lines, a moonlit left edge, roots spread at the foot. */
function trunk (c, x0, width, foot, { fill, rim, bark, moss }, seed)
{
    for (let y = 0; y < foot; y++) {
        const sway = Math.sin(y / (37 + seed % 11) + seed) * 1.5;
        const flare = y > foot - 14 ? Math.pow((y - (foot - 14)) / 14, 2) * width * 0.7 : 0;   // the roots
        const left = Math.round(x0 + sway - width / 2 - flare), right = Math.round(x0 + sway + width / 2 + flare);
        for (let x = left; x <= right; x++) {
            const edge = x === left ? rim : x === left + 1 && width > 6 ? mixHex(rim, fill, 0.5) : fill;
            const line = width > 4 && (x - left) % 5 === 2 && hash(x - left, Math.floor(y / 6), seed) < 0.55;
            const mossy = moss && x - left < width * 0.45 && y > foot * 0.45 && noise(x - left, y, 8, seed, 640) > 0.66 - (y / foot) * 0.12 && (x + y) % 3 !== 0;
            c.put(x, y, mossy ? moss : line && edge === fill ? bark : edge);
        }
    }
}

/**
 * The canopy along the top: a band of leaves with round clumps hanging from it down to about `depth` px, each clump's
 * upper left lit faintly by the moon above.
 */
function canopy (c, depth, { fill, light }, seed)
{
    for (let x = 0; x < c.w; x++) for (let y = 0; y < depth * 0.45; y++) c.put(x, y, fill);
    const clumps = Math.round(c.w / 22);
    for (let i = 0; i < clumps; i++) {
        const cx = (i + hash(i, seed) * 0.8) * c.w / clumps, r = 9 + hash(i, seed, 2) * depth * 0.3;
        const cy = depth * 0.45 + hash(i, seed, 3) * depth * 0.35 - r * 0.4;
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
            const d = Math.hypot(x, y * 1.2) / r + (hash(Math.round(cx + x), Math.round(cy + y), seed) - 0.5) * 0.18;
            if (d > 1) continue;
            const lit = d > 0.72 && x < 0 && y < 0 && (x + y) % 2 === 0;
            c.put(cx + x, cy + y, lit ? light : fill);
        }
    }
}

/** A shaft of moonlight through a gap in the canopy: a thin dithered slant, fading toward the ground. */
function moonbeam (c, x0, width, length, hex, strength)
{
    for (let y = 0; y < length; y++) for (let k = 0; k < width; k++) {
        if ((k + y) % 2 === 1) continue;
        c.put(x0 + k + y * 0.25, y, hex, strength * (1 - y / length));
    }
}

/** Far behind: the night between the trunks, rows of thin far trunks, moonbeams, a few far fireflies. Opaque. */
function nightBack ()
{
    const c = canvas(480);
    bandedSky(c, [[0, '#06070f'], [0.4, '#0a0d1c'], [0.75, '#0d1222'], [0.9, '#0b0f1c'], [1, '#080a14']]);
    for (let i = 0; i < 26; i++) {
        const x = Math.floor(hash(i, 101) * c.w), w = 2 + Math.floor(hash(i, 102) * 4);
        trunk(c, x, w, H, { fill: '#111628', rim: '#1a2238', bark: '#0e1222' }, i);
    }
    canopy(c, 40, { fill: '#080a14', light: '#141a30' }, 3);
    for (const [x, w] of [[96, 10], [300, 7], [410, 5]]) moonbeam(c, x, w, 230, '#7080c0', 0.4);
    for (let i = 0; i < 9; i++) c.put(Math.floor(hash(i, 103) * c.w), 90 + Math.floor(hash(i, 104) * 130), '#c8ff5a', 0.5);
    return c;
}

/** Far trunks, closer together than the cave's columns, a leafy band over them and the dark forest floor. */
function nightFar ()
{
    const c = canvas(512);
    for (let i = 0; i < 11; i++) {
        const x = i * 46 + hash(i, 111) * 26, w = 6 + Math.floor(hash(i, 112) * 6);
        trunk(c, x, w, H - 18, { fill: '#141a2e', rim: '#25304e', bark: '#10142a' }, 20 + i);
    }
    canopy(c, 56, { fill: '#0d1422', light: '#1c2a46' }, 11);
    for (const [x, w] of [[150, 12], [390, 8]]) moonbeam(c, x, w, 240, '#7a8ac8', 0.3);
    for (let x = 0; x < c.w; x++) {
        const top = H - 22 + Math.round(noise(x, 0, 32, 113, c.w) * 6);
        for (let y = top; y < H; y++) c.put(x, y, y === top ? '#1a2a36' : '#0d1420');
    }
    return c;
}

/** Big mossy trunks with roots, hanging moss strands, a few glowing mushrooms at their feet. */
function nightMid ()
{
    const c = canvas(640);
    const look = { fill: '#182033', rim: '#344a6a', bark: '#121828', moss: '#1f3a3c' };
    for (const [x, w, i] of [[70, 18, 0], [250, 24, 1], [410, 14, 2], [560, 20, 3]]) {
        trunk(c, x, w, H - 8, look, 40 + i);
        for (const [dx, dy] of [[-w, -2], [w * 0.8, 0], [-w * 0.4, 1]]) {        // glowing caps among the roots
            const mx = Math.round(x + dx), my = H - 10 + dy;
            glow(c, mx, my - 1, 6, '#8ff5e4', 0.25);
            for (const [ox, oy, col] of [[-1, 0, '#8ff5e4'], [0, 0, '#c8fff4'], [1, 0, '#8ff5e4'], [0, 1, '#d8efe4']]) c.put(mx + ox, my + oy, col);
        }
    }
    canopy(c, 64, { fill: '#0f1826', light: '#1e3044' }, 21);
    for (let i = 0; i < 14; i++) {                                               // moss hanging from the canopy
        const x = Math.floor(hash(i, 121) * c.w), len = 20 + Math.floor(hash(i, 122) * 50);
        for (let y = 40; y < 40 + len; y++) c.put(x + Math.round(Math.sin(y / 6 + i) * 0.6), y, y > 40 + len - 4 ? '#2e5a50' : '#1e3a38');
    }
    return c;
}

/** Close by, nearly black: huge trunks at the edges of the view and vines, ferns along the bottom. */
function nightNear ()
{
    const c = canvas(704);
    const look = { fill: '#090b12', rim: '#161c2c', bark: '#07080e' };
    for (const [x, w, i] of [[120, 40, 0], [520, 30, 1]]) trunk(c, x, w, H, look, 60 + i);
    for (let i = 0; i < 5; i++) {                                                 // vines hanging down
        let x = 230 + i * 70 + hash(i, 131) * 30;
        const len = 60 + hash(i, 132) * 100;
        for (let y = 0; y < len; y++) {
            x += Math.sin(y / (11 + i)) * 0.3;
            c.put(x, y, '#0c1210');
            if (hash(y, i, 133) < 0.08) { c.put(x - 1, y + 1, '#0f1a16'); c.put(x + 1, y + 2, '#0f1a16'); }
        }
    }
    for (let i = 0; i < 9; i++) {                                                 // ferns: fans of fronds from the floor
        const fx = 20 + i * 78 + hash(i, 134) * 30;
        for (let f = -3; f <= 3; f++) {
            const len = 16 + hash(i, f, 135) * 10;
            for (let k = 0; k < len; k++) c.put(fx + f * k * 0.35, H - 1 - k * (1 - Math.abs(f) * 0.12), '#0a100e');
        }
    }
    return c;
}

// ── Up the hill at first light (level 7, M15 step 8) ──────────────────────────────────────────
// Two skies with the same far ridges: the night at the hill's foot and the first light at its top (faded in by height),
// then the valley with the river and mist, pines on the slopes and rocks with heather close by. The layers below the skies
// are drawn as lit by the first light; the level tints them darker at the foot (`tint` → `tintTo` as the cat climbs).

/** The far mountain ridges (two ranges, the far one hazier) and the land under them, shared by both skies. */
function ridges (c, { far, farRim, near, nearRim, land })
{
    for (let x = 0; x < c.w; x++) {
        const top1 = 150 + Math.round(noise(x, 0, 60, 141, c.w) * 34 + noise(x, 0, 20, 142, c.w) * 8);
        for (let y = top1; y < H; y++) c.put(x, y, y === top1 ? farRim : far);
        const top2 = 178 + Math.round(noise(x, 0, 80, 143, c.w) * 30 + noise(x, 0, 16, 144, c.w) * 6);
        for (let y = top2; y < H; y++) c.put(x, y, y === top2 ? nearRim : y > 236 ? land : near);
    }
}

/** At the hill's foot: the night sky (its top is the level's sky colour), stars, the old moon low, the ridges dark. */
function hillSkyNight ()
{
    const c = canvas(480);
    bandedSky(c, [[0, '#10122e'], [0.3, '#181c42'], [0.5, '#262a56'], [0.62, '#363866'], [0.72, '#4a4774']]);
    for (let i = 0; i < 80; i++) {
        const x = Math.floor(hash(i, 151) * c.w), y = Math.floor(Math.pow(hash(i, 152), 1.5) * 160);
        c.put(x, y, hash(i, 153) < 0.25 ? '#ffffff' : '#b9bfe8', hash(i, 154) < 0.5 ? 1 : 0.55);
    }
    const mx = 360, my = 96, r = 8;                     // the old moon, a thin sickle
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d <= r && Math.hypot(x + r * 0.55, y) >= r * 0.88) c.put(mx + x, my + y, '#ece4c4');
        else if (d > r && d <= r + 6 && (x + y) % 2 === 0) c.put(mx + x, my + y, '#cfd4ff', 0.18 * (1 - (d - r) / 6));
    }
    ridges(c, { far: '#2a2c52', farRim: '#3a3c66', near: '#1e2042', nearRim: '#2c2e54', land: '#181a36' });
    return c;
}

/**
 * At the hill's top: the first light. Night blue overhead (the dawn level's sky colour, so the levels join), paling to a
 * cold lavender and a thin rose glow behind the ridges, a few last stars, the ridges with pale lit crests.
 */
function hillSkyDawn ()
{
    const c = canvas(480);
    bandedSky(c, [[0, '#121a3a'], [0.24, '#1e2a52'], [0.42, '#36446e'], [0.56, '#5e6690'], [0.66, '#9a90b4'], [0.72, '#d0a8b4'], [0.78, '#e8bca8']]);
    for (let i = 0; i < 30; i++) {
        const x = Math.floor(hash(i, 161) * c.w), y = Math.floor(Math.pow(hash(i, 162), 2) * 90);
        c.put(x, y, '#c8d0f4', hash(i, 163) < 0.4 ? 0.8 : 0.4);
    }
    for (let k = 0; k < 5; k++) {                       // thin clouds, lit from below
        const cx = Math.floor(hash(k, 164) * c.w), cy = 70 + Math.floor(hash(k, 165) * 60), len = 30 + Math.floor(hash(k, 166) * 50);
        for (let x = -len / 2; x < len / 2; x++) {
            const thick = Math.max(1, Math.round(2 * Math.cos(x / len * Math.PI)));
            for (let y = 0; y < thick; y++) c.put(cx + x, cy + y, y === thick - 1 ? '#c89cb0' : '#8a86b0', 0.8);
        }
    }
    ridges(c, { far: '#4a4c78', farRim: '#b8a0b8', near: '#33365e', nearRim: '#6e6c96', land: '#262a4c' });
    return c;
}

/** A pine: a narrow trunk and tiers of drooping branches, the left side lit; `h` tall, standing on (x, foot). */
function pine (c, x, foot, h, { fill, light, trunk: bark })
{
    for (let y = 0; y < 3; y++) c.put(x, foot - y, bark);
    const tiers = Math.max(3, Math.round(h / 7));
    for (let y = 0; y < h; y++) {
        const t = (y + 1) / h, tier = (t * tiers) % 1;          // y = 0 is the tip; each tier widens downwards
        const half = Math.max(0, Math.round(t * h * 0.26 * (0.55 + tier * 0.45)));
        const yy = foot - 3 - (h - 1 - y);
        for (let dx = -half; dx <= half; dx++) c.put(x + dx, yy, dx < 0 && dx > -half - 1 && (dx + y) % 3 === 0 ? light : fill);
    }
}

/** Mist: dithered, translucent bands along y, thicker in the middle. */
function mist (c, y0, depth, hex, strength, seed)
{
    for (let y = 0; y < depth; y++) for (let x = 0; x < c.w; x++) {
        const k = 1 - Math.abs(y - depth / 2) / (depth / 2);
        const n = noise(x, y, 32, seed, c.w);
        if ((x + y) % 2 === 0 && n > 0.35) c.put(x, y0 + y, hex, strength * k * (n - 0.35) * 1.6);
    }
}

/** The valley far below: rolling hills with pines, the river winding through, mist lying over it. Transparent above. */
function hillFar ()
{
    const c = canvas(512);
    const crest = x => 168 + Math.round(noise(x, 0, 64, 171, c.w) * 26 + noise(x, 0, 16, 172, c.w) * 5);
    for (let x = 0; x < c.w; x++) {
        const top = crest(x);
        for (let y = top; y < H; y++) c.put(x, y, y === top ? '#5e6a8c' : y < top + 3 ? '#4a5678' : '#3a4566');
    }
    for (let i = 0; i < 40; i++) {
        const x = Math.floor(hash(i, 173) * c.w);
        pine(c, x, crest(x) + 2, 6 + Math.floor(hash(i, 174) * 6), { fill: '#2e3858', light: '#4a5678', trunk: '#2a3048' });
    }
    // The river: a band winding across the valley floor, mirroring the pale sky, lighter streaks on the water.
    for (let x = 0; x < c.w; x++) {
        const mid = 238 + Math.round(Math.sin((x / c.w) * Math.PI * 4) * 6 + noise(x, 0, 32, 175, c.w) * 4), half = 3 + Math.round(noise(x, 0, 64, 176, c.w) * 2);
        for (let y = mid - half; y <= mid + half; y++) c.put(x, y, y === mid - half ? '#2a3250' : hash(x, Math.floor(x / 5), y, 177) < 0.05 ? '#b4b8d8' : y < mid ? '#7a82aa' : '#6a7298');
    }
    mist(c, 214, 24, '#d8daf0', 0.5, 178);
    mist(c, 246, 22, '#d8daf0', 0.4, 179);
    return c;
}

/** The slopes nearer by: rock outcrops with pines on them and mist at their feet. Transparent above. */
function hillMid ()
{
    const c = canvas(640);
    const crest = x => 196 + Math.round(noise(x, 0, 80, 181, c.w) * 36 + noise(x, 0, 20, 182, c.w) * 6);
    for (let x = 0; x < c.w; x++) {
        const top = crest(x);
        for (let y = top; y < H; y++) {
            const strata = (y + Math.round(Math.sin(x / 19) * 2)) % 7 === 0;
            c.put(x, y, y === top ? '#6c7896' : strata ? '#3e4a68' : '#46526e');
        }
    }
    for (let i = 0; i < 22; i++) {
        const x = Math.floor(hash(i, 183) * c.w);
        pine(c, x, crest(x) + 2, 14 + Math.floor(hash(i, 184) * 16), { fill: '#24304a', light: '#3e4e6c', trunk: '#221e30' });
    }
    mist(c, 238, 30, '#e0e2f4', 0.35, 185);
    return c;
}

/** Close by and dark: boulders, heather bushes and tufts of dry grass along the bottom. Transparent above. */
function hillNear ()
{
    const c = canvas(704);
    const rock = '#2a2e44', rockL = '#3e4460';
    for (let i = 0; i < 6; i++) {                                                    // boulders
        const cx = 50 + i * 118 + hash(i, 191) * 40, rx = 16 + hash(i, 192) * 22, ry = 10 + hash(i, 193) * 14;
        for (let y = -ry; y <= 0; y++) for (let x = -rx; x <= rx; x++) {
            const d = (x / rx) ** 2 + (y / ry) ** 2 + (hash(Math.round(cx + x), y, 194) - 0.5) * 0.12;
            if (d <= 1) c.put(cx + x, H - 1 + y, d > 0.8 && x < 0 && y < -ry * 0.3 ? rockL : rock);
        }
    }
    for (let i = 0; i < 10; i++) {                                                   // heather: round, dense bushes
        const cx = 20 + i * 70 + hash(i, 195) * 30, r = 7 + hash(i, 196) * 6;
        for (let y = -r; y <= 0; y++) for (let x = -r * 1.4; x <= r * 1.4; x++) {
            if ((x / (r * 1.4)) ** 2 + (y / r) ** 2 + (hash(Math.round(cx + x), y, 197) - 0.5) * 0.3 > 1) continue;
            c.put(cx + x, H - 1 + y, hash(Math.round(cx + x), y, 198) < 0.08 ? '#5a3a5c' : '#1e2434');
        }
    }
    for (let i = 0; i < 24; i++) {                                                   // dry grass tufts
        const fx = Math.floor(hash(i, 199) * c.w);
        for (let f = -2; f <= 2; f++) {
            const len = 6 + hash(i, f, 200) * 8;
            for (let k = 0; k < len; k++) c.put(fx + f * k * 0.3, H - 1 - k, k > len - 3 ? '#4a4a5a' : '#262a38');
        }
    }
    return c;
}

// ── Down the hill on a sled (level 8, M16 step 8) ──────────────────────────────────────────────
// Under the hill top's first-light sky (the hill's `hill-sky-dawn`): snowy peaks far off with the valley below and, in it,
// a cottage whose chimney smokes (where the cat is going), snowy slopes with spruces nearer, drifts close by. The level fades
// the dawn's forest layers in over these toward the foot of the hill.

/** A snowy spruce silhouette `h` tall on (x, foot): tiers with snow lying on their upper edges. */
function snowyPine (c, x, foot, h, { fill, snow, trunk: bark }, seed)
{
    pine(c, x, foot, h, { fill, light: fill, trunk: bark });
    const tiers = Math.max(3, Math.round(h / 7));
    for (let k = 0; k < tiers; k++) {
        const yy = foot - 3 - h + Math.round((k + 1) * h / tiers) - Math.round(h / tiers) + 1;
        const half = Math.round((k + 1) / tiers * h * 0.26 * 0.6);
        for (let dx = -half; dx <= half; dx++) if (hash(x + dx, k, seed) < 0.7) c.put(x + dx, yy, snow);
    }
    c.put(x, foot - 3 - h + 1, snow);
}

/** Where the cottage stands in sled-far: in view from the summit (the camera near the left end, the layer at 0.25). */
const SLED_COTTAGE_X = 380;
/** Far: peaks under snow (lit crests), the valley below with a dark wood, the cottage and its smoke, mist. Transparent above. */
function sledFar ()
{
    const c = canvas(960);
    // Peaks: triangles (wrapping round the width); a column's top is the highest of them there, lit on the peak's left.
    const peaks = Array.from({ length: 11 }, (_, i) => ({ cx: i * 88 + hash(i, 301) * 50, h: 40 + hash(i, 302) * 52, w: 60 + hash(i, 303) * 50 }));
    for (let x = 0; x < c.w; x++) {
        let top = 196, lit = true;
        for (const p of peaks) {
            const d = ((x - p.cx) % c.w + c.w * 1.5) % c.w - c.w / 2;
            if (Math.abs(d) >= p.w) continue;
            const y = Math.round(196 - p.h * (1 - Math.abs(d) / p.w) + noise(x, 0, 8, 304, c.w) * 3);
            if (y < top) { top = y; lit = d < 0; }
        }
        const snowLine = 150 + Math.round(noise(x, 0, 40, 305, c.w) * 14);
        for (let y = top; y < H; y++) {
            const snow = y < snowLine || y < top + 6;
            c.put(x, y, y === top ? (lit ? '#e8ecf8' : '#b4bcdc') : snow ? (lit ? '#b8c0e0' : '#8890b8') : lit ? '#6e76a0' : '#5c6490');
        }
    }
    const valley = x => 206 + Math.round(noise(x, 0, 80, 306, c.w) * 14);
    for (let x = 0; x < c.w; x++) {
        const top = valley(x);
        for (let y = top; y < H; y++) c.put(x, y, y === top ? '#9aa2c8' : y < top + 6 ? '#7a82aa' : '#5a6290');
    }
    for (let i = 0; i < 70; i++) {                                                  // the wood in the valley
        const x = Math.floor(hash(i, 304) * c.w);
        if (Math.abs(x - SLED_COTTAGE_X) < 22) continue;
        pine(c, x, valley(x) + 3, 5 + Math.floor(hash(i, 305) * 5), { fill: '#3a4266', light: '#4a5276', trunk: '#30304a' });
    }
    // The cottage (seen from the summit, M16 step 10): a snowy roof, a lit window, the chimney and its smoke drifting up and left.
    const cx = SLED_COTTAGE_X, base = valley(cx) + 2;
    for (let y = base - 7; y <= base; y++) for (let x = cx - 6; x <= cx + 6; x++) c.put(x, y, '#5a4a52');
    for (let k = 0; k <= 8; k++) for (let x = cx - 8 + k; x <= cx + 8 - k; x++) c.put(x, base - 8 - k / 1.4, k === 0 ? '#c8d0ec' : '#eef2fc');
    for (const [x, y] of [[cx - 3, base - 4], [cx - 2, base - 4], [cx - 3, base - 3], [cx - 2, base - 3]]) c.put(x, y, '#ffd890');
    for (let y = base - 17; y < base - 10; y++) { c.put(cx + 4, y, '#4a3a42'); c.put(cx + 5, y, '#4a3a42'); }
    for (let k = 0; k < 46; k++) {
        const y = base - 19 - k, x = cx + 4.5 - k * 0.35 + Math.sin(k / 5) * 2.2, r = 1.2 + k / 18;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && (x + dx + y + dy) % 2 < 1.2) c.put(x + dx, y + dy, '#d4d4e4', 0.55 * (1 - k / 46));
        }
    }
    mist(c, 222, 22, '#d8daf0', 0.45, 307);
    return c;
}

/** Nearer: rounded snowy hills, spruces loaded with snow on them. Transparent above. */
function sledMid ()
{
    const c = canvas(640);
    const crest = x => 180 + Math.round(noise(x, 0, 96, 311, c.w) * 40 + noise(x, 0, 24, 312, c.w) * 6);
    const SHADE = ['#a4acd0', '#9aa2c8', '#9098c0', '#868eb8', '#7c84b0'];
    for (let x = 0; x < c.w; x++) {
        const top = crest(x), slope = crest(x + 8) - crest(x - 8);
        for (let y = top; y < H; y++) {
            const k = Math.min(SHADE.length - 1, Math.floor((y - top) / 14) + (slope > 4 ? 1 : 0));
            c.put(x, y, y === top ? '#eef2fc' : y < top + 3 ? '#c4cce6' : (y * 3 + x) % 17 === 0 ? SHADE[Math.max(0, k - 1)] : SHADE[k]);
        }
    }
    for (let i = 0; i < 26; i++) {
        const x = Math.floor(hash(i, 313) * c.w);
        snowyPine(c, x, crest(x) + 3, 16 + Math.floor(hash(i, 314) * 22), { fill: '#28384e', snow: '#dce4f4', trunk: '#221e30' }, 315 + i);
    }
    mist(c, 236, 30, '#e8ecf8', 0.3, 316);
    return c;
}

/** Close by: snow drifts with dark spruce tops sticking out of them and a few bare twigs. Transparent above. */
function sledNear ()
{
    const c = canvas(704);
    for (let i = 0; i < 12; i++) {                                                   // spruces half buried, dark against the snow
        const x = 20 + i * 58 + Math.floor(hash(i, 321) * 30);
        snowyPine(c, x, H + 2, 34 + Math.floor(hash(i, 322) * 30), { fill: '#1c2838', snow: '#c8d2ea', trunk: '#181624' }, 323 + i);
    }
    const drift = x => 236 + Math.round(noise(x, 0, 88, 324, c.w) * 18 + noise(x, 0, 22, 325, c.w) * 4);
    for (let x = 0; x < c.w; x++) {
        const top = drift(x);
        for (let y = top; y < H; y++) c.put(x, y, y === top ? '#e4eaf8' : y < top + 2 ? '#b8c2e0' : '#7a84aa');
    }
    for (let i = 0; i < 14; i++) {                                                   // twigs out of the drifts
        const x = Math.floor(hash(i, 326) * c.w), top = drift(x), len = 5 + hash(i, 327) * 7;
        for (let k = 0; k < len; k++) c.put(x + k * 0.3, top - k, '#3a3040');
    }
    return c;
}

// ── PNG ──────────────────────────────────────────────────────────────────────────────────────
function png ({ w, data, h = H })
{
    const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, body) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
        const td = Buffer.concat([Buffer.from(type), body]);
        const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) data.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const OUT = process.argv[2] ?? 'public/assets/own/parallax';
mkdirSync(OUT, { recursive: true });
for (const [name, draw] of [['cave-back', back], ['cave-far', far], ['cave-mid', mid], ['cave-near', near], ['dusk-sky', duskSky], ['dawn-sky-night', dawnSkyNight], ['dawn-sky-day', dawnSkyDay], ['dawn-sun', dawnSun], ['night-back', nightBack], ['night-far', nightFar], ['night-mid', nightMid], ['night-near', nightNear], ['hill-sky', hillSkyNight], ['hill-sky-dawn', hillSkyDawn], ['hill-far', hillFar], ['hill-mid', hillMid], ['hill-near', hillNear], ['sled-far', sledFar], ['sled-mid', sledMid], ['sled-near', sledNear]]) {
    const layer = draw();
    writeFileSync(`${OUT}/${name}.png`, png(layer));
    console.log(`${OUT}/${name}.png  ${layer.w}×${layer.h ?? H}`);
}
