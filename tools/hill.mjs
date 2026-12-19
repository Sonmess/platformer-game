// Project-owned props for the hill (level 7, M15 step 8), drawn procedurally. Run: `node tools/hill.mjs [outDir]` → PNGs
// in public/assets/own/hill/: the dry tree on the hilltop (the owl lands on it), boulders big and small, a heather bush,
// a tuft of dry grass and the spruce whose low branches hide the cat from the owl (a Tiled `cover`, 7 × 3 tiles); at
// the summit's far side the old signpost (as in tools/sled.mjs) and patches of snow (2026-12-18). Colours
// of the first light, a 1px dark outline like the other props. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// ── Helpers (as in tools/night.mjs) ──────────────────────────────────────────────────────────
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const OUTLINE = '#100e1a';

function canvas (w, h)
{
    const data = Buffer.alloc(w * h * 4);
    const put = (x, y, hex, alpha = 1) => {
        x = Math.round(x); y = Math.round(y);
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const i = (y * w + x) * 4, [r, g, b] = rgb(hex);
        const a0 = data[i + 3] / 255, a = alpha + a0 * (1 - alpha);
        if (a === 0) return;
        data[i] = Math.round((r * alpha + data[i] * a0 * (1 - alpha)) / a);
        data[i + 1] = Math.round((g * alpha + data[i + 1] * a0 * (1 - alpha)) / a);
        data[i + 2] = Math.round((b * alpha + data[i + 2] * a0 * (1 - alpha)) / a);
        data[i + 3] = Math.round(a * 255);
    };
    const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : data[(y * w + x) * 4 + 3];
    return { data, put, get, w, h };
}

/** A dark 1px outline around every opaque shape (only where it is fully transparent). */
function outline (c)
{
    const edge = [];
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
        if (c.get(x, y) > 0) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.get(x + dx, y + dy) > 200)) edge.push([x, y]);
    }
    for (const [x, y] of edge) c.put(x, y, OUTLINE);
    return c;
}

/** A thick line from (x0, y0) to (x1, y1), `w0` wide at its start and `w1` at its end; the left / upper edge lit. */
function limb (c, x0, y0, x1, y1, w0, w1, { fill, light, dark })
{
    const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.ceil(len * 2);
    for (let i = 0; i <= steps; i++) {
        const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = (w0 + (w1 - w0) * t) / 2;
        for (let dy = -r; dy <= r; dy += 0.5) for (let dx = -r; dx <= r; dx += 0.5) {
            if (dx * dx + dy * dy > r * r) continue;
            const side = dx + dy * 0.3;
            c.put(x + dx, y + dy, side < -r * 0.45 ? light : side > r * 0.5 ? dark : fill);
        }
    }
}

// ── Props ────────────────────────────────────────────────────────────────────────────────────
const WOOD = { fill: '#6e5a5a', light: '#a08a86', dark: '#3e3038' };

/**
 * The dry tree on the hilltop (64 × 88, feet at the bottom centre): a bare, wind-bent trunk leaning left (the wind blows
 * that way), a split in the bark, crooked branches; the long branch on the left is where the owl will land (step 9).
 */
function deadTree ()
{
    const c = canvas(64, 88);
    limb(c, 34, 87, 33, 60, 9, 7, WOOD);              // the trunk, roots flared
    limb(c, 26, 87, 31, 80, 4, 3, WOOD);
    limb(c, 42, 87, 36, 81, 4, 3, WOOD);
    limb(c, 33, 61, 28, 36, 7, 5, WOOD);              // bent with the wind
    limb(c, 28, 37, 25, 14, 5, 2, WOOD);
    limb(c, 30, 52, 8, 42, 4, 2, WOOD);               // the owl's branch: long and level
    limb(c, 8, 42, 3, 36, 2, 1, WOOD);
    limb(c, 18, 46, 14, 38, 2, 1, WOOD);
    limb(c, 31, 44, 50, 30, 4, 2, WOOD);              // right, up and broken off
    limb(c, 44, 34, 52, 37, 2, 1, WOOD);
    limb(c, 27, 30, 16, 20, 3, 1, WOOD);
    limb(c, 26, 22, 34, 10, 2, 1, WOOD);
    for (let y = 66; y < 80; y++) c.put(35 + (y % 5 < 2 ? 0 : 1), y, WOOD.dark);    // a split in the bark
    for (const [x, y] of [[31, 70], [36, 58], [30, 48]]) c.put(x, y, '#c0aca4');      // pale, bare wood
    return outline(c);
}

/** A boulder: lumpy, its upper left lit, lichen spots, a crack. */
function boulder (w, h, seed)
{
    const c = canvas(w, h), cx = w / 2 - 0.5, rx = w / 2 - 1, ry = h - 2;
    const R = { fill: '#5c6280', light: '#8a90ae', dark: '#3c405a', lichen: '#8aa070', lichenL: '#b4c48c' };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = (x - cx) / rx, dy = (y - (h - 1)) / ry;
        const d = dx * dx + dy * dy + (hash(x, y, seed) - 0.5) * 0.08 + Math.sin(x * 0.7 + seed) * 0.03;
        if (d > 1 || y > h - 1) continue;
        const lit = dx + dy * 1.2 < -0.75, shade = dx - dy * 0.3 > 0.55 || y > h - 3;
        c.put(x, y, lit ? R.light : shade ? R.dark : R.fill);
        if (hash(x, y, seed, 2) < 0.05 && !shade) c.put(x, y, hash(x, y, 3) < 0.5 ? R.lichen : R.lichenL);
    }
    for (let k = 0, x = Math.round(cx + w * 0.12), y = Math.round(h * 0.35); k < h * 0.4; k++, y++) { c.put(x, y, R.dark); if (k % 3 === 2) x++; }
    return outline(c);
}

/** A heather bush (28 × 18): dense and round, dark green-violet with pale pink flowers on the top. */
function bush ()
{
    const c = canvas(28, 18);
    const B = { fill: '#33425a', light: '#4e6478', dark: '#222c40', flower: '#d8a0c8', flowerL: '#f4d0e8' };
    for (const [cx, cy, r] of [[9, 12, 7], [18, 11, 8], [14, 8, 6], [23, 14, 4], [5, 15, 3]]) {
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
            const d = Math.hypot(x, y * 1.15) / r + (hash(cx + x, cy + y, 31) - 0.5) * 0.25;
            if (d > 1 || cy + y > 17) continue;
            c.put(cx + x, cy + y, d > 0.7 && x + y < 0 ? B.light : d > 0.75 && x + y > 2 ? B.dark : B.fill);
        }
    }
    for (let i = 0; i < 14; i++) {
        const x = 3 + Math.floor(hash(i, 33) * 22), y = 3 + Math.floor(hash(i, 34) * 8);
        if (c.get(x, y) > 200) c.put(x, y, hash(i, 35) < 0.4 ? B.flowerL : B.flower);
    }
    return outline(c);
}

/** A tuft of dry grass (16 × 12): pale, wind-bent blades. No outline (thin blades read better without). */
function grass ()
{
    const c = canvas(16, 12);
    for (let f = 0; f < 9; f++) {
        const x0 = 2 + f * 1.4, len = 6 + hash(f, 41) * 5, lean = -0.25 - hash(f, 42) * 0.3;
        for (let k = 0; k < len; k++) c.put(x0 + lean * k * (k / len), 11 - k, k > len - 3 ? '#c8b894' : k > len / 2 ? '#9a8c74' : '#6a6058');
    }
    return c;
}

/**
 * The spruce the cat shelters under (112 × 96 → a 7 × 3-tile `cover` at its foot): a straight trunk, tiers of drooping
 * branches widening downwards, the lowest skirt reaching the ground, the left edges lit by the first light, a few cones.
 */
function spruce ()
{
    const W = 112, H = 96, c = canvas(W, H), cx = W / 2 - 0.5;
    const S = { fill: '#2a4a48', light: '#46706a', dark: '#1a3034', tip: '#5a8a7a', cone: '#6a4a3a' };
    for (let y = 8; y < H; y++) for (let dx = -2; dx <= 2; dx++) c.put(cx + dx, y, dx < 0 ? WOOD.light : WOOD.dark);
    const tiers = [[0, 22, 10], [14, 40, 20], [30, 60, 30], [48, 80, 42], [64, 95, 55]];   // [top, bottom, half width]
    for (const [top, bottom, half] of tiers) {
        for (let y = top; y <= bottom; y++) {
            const t = (y - top) / (bottom - top), w = Math.max(1, half * Math.pow(t, 0.8));
            const droop = Math.round(t * 2);
            for (let x = -w; x <= w; x++) {
                const edge = Math.abs(x) > w - 2, ragged = edge && hash(Math.round(cx + x), y, 51) < 0.4;
                if (ragged) continue;
                const lit = x < -w * 0.45 && (x + y) % 3 !== 0, shade = x > w * 0.5 || y > bottom - 2;
                c.put(cx + x, y + (edge ? droop : 0), lit ? S.light : shade ? S.dark : S.fill);
            }
            if (y === bottom) for (let x = -w; x <= w; x += 3) c.put(cx + x, y + 1, S.dark);   // needles hanging at the rim
        }
    }
    for (let i = 0; i < 18; i++) {                                                         // pale new tips
        const x = Math.floor(hash(i, 52) * W), y = 10 + Math.floor(hash(i, 53) * (H - 14));
        if (c.get(x, y) > 200 && c.get(x - 2, y) > 200) c.put(x, y, S.tip);
    }
    for (const [x, y] of [[44, 50], [70, 66], [36, 78], [80, 84]]) { c.put(x, y, S.cone); c.put(x, y + 1, S.cone); }
    return outline(c);
}

// ── The summit's far side (2026-12-18): what links the hill to the sled ride ─────────────────────────────────────
// The old wooden signpost at the summit (22 × 30, its foot on the bottom row): the same one the sled ride starts by
// (tools/sled.mjs, its colours): a post, two boards pointing down the far side (right) and back (left), snow on top.
const SIGN_WOOD = { fill: '#8a5e3a', light: '#b8865a', dark: '#5a3a26' };
const SNOW = { fill: '#dfe8f6', light: '#f8fbff', dark: '#a8b8d6' };
function signpost ()
{
    const c = canvas(22, 30);
    for (let y = 4; y < 30; y++) for (let x = 10; x <= 11; x++) c.put(x, y, x === 10 ? SIGN_WOOD.light : SIGN_WOOD.dark);
    const board = (y, from, to, tip) => {
        for (let yy = y; yy < y + 5; yy++) for (let x = from; x <= to; x++) c.put(x, yy, yy === y ? SIGN_WOOD.light : yy === y + 4 ? SIGN_WOOD.dark : (x + yy) % 6 === 0 ? SIGN_WOOD.dark : SIGN_WOOD.fill);
        for (let k = 1; k <= 2; k++) for (let yy = y + k; yy < y + 5 - k; yy++) c.put(tip + (tip > to ? k - 1 : 1 - k), yy, SIGN_WOOD.fill);
        for (let x = from; x <= to; x++) c.put(x, y - 1, x % 3 === 0 ? SNOW.light : SNOW.fill);
    };
    board(6, 4, 18, 19);                    // down the far side (right)
    board(14, 3, 16, 2);                    // back down the way the cat came (left)
    for (let x = 9; x <= 12; x++) c.put(x, 3, SNOW.fill);
    for (let x = 6; x <= 15; x++) c.put(x, 29, SNOW.dark);
    return outline(c);
}
/** A patch of old snow on the ground (`w` × `h`, its bottom on the bottom row): the far side's snowfield begins. */
function snowPatch (w, h, seed)
{
    const c = canvas(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = (x - (w - 1) / 2) / ((w - 1) / 2), top = h - 1 - (h - 1) * (1 - dx * dx) * (0.75 + hash(x, seed) * 0.25);
        if (y < top) continue;
        c.put(x, y, y >= h - 1 ? SNOW.dark : y - top < 1 ? SNOW.light : (x + y + seed) % 7 === 0 ? SNOW.dark : SNOW.fill);
    }
    return outline(c);
}

// ── PNG ──────────────────────────────────────────────────────────────────────────────────────
function png ({ data, w: W, h: H })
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
    ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
    const raw = Buffer.alloc((W * 4 + 1) * H);
    for (let y = 0; y < H; y++) data.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const OUT = process.argv[2] ?? 'public/assets/own/hill';
mkdirSync(OUT, { recursive: true });
const ART = { 'dead-tree': deadTree(), rock: boulder(30, 20, 1), 'rock-small': boulder(16, 10, 2), bush: bush(), grass: grass(), spruce: spruce(),
    sign: signpost(), snow: snowPatch(28, 7, 1), 'snow-small': snowPatch(14, 4, 2) };
for (const [name, c] of Object.entries(ART)) {
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
