// Project-owned art for the sled ride down the hill (level 8, M16 step 8), drawn procedurally. Run: `node tools/sled.mjs
// [outDir]` → PNGs in public/assets/own/sled/: the sled, the things on the track (a snowy rock, a stump, a log, a snow
// bump, a spruce bowed over the track by snow to duck under), a tall snowy spruce (behind each snow cap), the snow cap's lump and
// pile, and the animals crossing the track as frame sheets (a white winter hare, a deer); for the story (step 10) the
// signpost on the summit and the leaf pile at the foot. The hill top's first light: cold
// blue snow, dark greens; a 1px dark outline like the other props. Deterministic.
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

/** Frames side by side in one sheet (each `w` wide). */
function sheet (frames)
{
    const w = frames[0].w, h = frames[0].h, c = canvas(w * frames.length, h);
    frames.forEach((f, i) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4;
        if (f.data[k + 3]) c.data.set(f.data.subarray(k, k + 4), (y * c.w + i * w + x) * 4);
    } });
    return c;
}
/** A filled ellipse (centre, radii), lit upper left, shaded lower right. */
function ellipse (c, cx, cy, rx, ry, { fill, light, dark }, seed = 0, rough = 0)
{
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy + (hash(x, y, seed) - 0.5) * rough > 1) continue;
        c.put(x, y, dx + dy < -0.8 ? light : dx + dy > 0.7 ? dark : fill);
    }
}

const SNOW = { fill: '#dfe8f6', light: '#f8fbff', dark: '#a8b8d6' };
const WOOD = { fill: '#8a5e3a', light: '#b8865a', dark: '#5a3a26' };
const BARK = { fill: '#5e4638', light: '#86685a', dark: '#3a2a24' };
const STONE = { fill: '#5c6280', light: '#8a90ae', dark: '#3c405a' };
const NEEDLES = { fill: '#2a4a48', light: '#46706a', dark: '#1a3034' };

/** Snow lying on a shape: from each column's top pixel, `depth` px of snow (thicker in the middle), sparkles. */
function snowOn (c, depth, seed)
{
    for (let x = 0; x < c.w; x++) {
        let top = -1;
        for (let y = 0; y < c.h; y++) if (c.get(x, y) > 200) { top = y; break; }
        if (top < 0) continue;
        const d = Math.max(1, Math.round(depth * (0.6 + 0.4 * Math.sin(Math.PI * (x + 0.5) / c.w)) + (hash(x, seed) - 0.5)));
        for (let y = top - 1; y < top - 1 + d; y++) c.put(x, y, y === top - 1 ? SNOW.light : y === top - 2 + d ? SNOW.dark : SNOW.fill);
        if (hash(x, seed, 7) < 0.12) c.put(x, top - 1, '#ffffff');
    }
}

// ── The sled (26 × 9, the runners' bottom on the bottom row, its front on the right) ───────────────────────────────────
function sled ()
{
    const c = canvas(26, 9);
    for (let x = 2; x <= 21; x++) { c.put(x, 4, WOOD.light); c.put(x, 5, WOOD.fill); c.put(x, 6, x % 5 === 0 ? WOOD.dark : WOOD.fill); }   // the slats
    const RUN = '#4a4e5e', RUNL = '#9aa0b4';
    for (let x = 1; x <= 21; x++) c.put(x, 8, x % 2 ? RUNL : RUN);                          // the runner, iron-shod
    for (const [x, y] of [[22, 8], [23, 7], [24, 6], [24, 5], [24, 4], [23, 3], [22, 3]]) c.put(x, y, RUNL);    // curled up in front
    for (const x of [4, 11, 18]) c.put(x, 7, WOOD.dark);                                     // the struts
    for (const [x, y] of [[21, 3], [20, 2], [19, 2], [18, 3]]) c.put(x, y, '#c8b088');       // the pull rope, looped
    return outline(c);
}

// ── Things on the track: each stands on its bottom row, centred on its Tiled rectangle ───────────────────────────────
function rock ()
{
    const c = canvas(16, 12);
    ellipse(c, 7.5, 7.5, 7, 5, STONE, 3, 0.15);
    for (let k = 0; k < 4; k++) c.put(9 + (k > 1 ? 1 : 0), 6 + k, STONE.dark);
    snowOn(c, 3, 1);
    return outline(c);
}
function stump ()
{
    const c = canvas(16, 15);
    for (let y = 4; y < 15; y++) for (let x = 2; x <= 13; x++) c.put(x, y, x < 4 ? BARK.light : x > 11 ? BARK.dark : (x + y * 3) % 7 === 0 ? BARK.dark : BARK.fill);
    for (const [x, y] of [[1, 14], [0, 14], [14, 14], [15, 14], [1, 13], [14, 13]]) c.put(x, y, BARK.dark);                // roots
    for (let x = 2; x <= 13; x++) c.put(x, 4, '#c8a078');                                                                  // the cut
    snowOn(c, 3, 2);
    return outline(c);
}
function log ()
{
    const c = canvas(32, 10);
    for (let y = 2; y < 10; y++) for (let x = 1; x <= 28; x++) c.put(x, y, y === 2 ? BARK.light : y > 7 ? BARK.dark : (x * 3 + y) % 9 === 0 ? BARK.dark : BARK.fill);
    ellipse(c, 28.5, 5.5, 2.5, 3.7, { fill: '#c8a078', light: '#e0c098', dark: '#8a6a4a' });                                  // the cut end, rings
    c.put(28, 5, '#8a6a4a'); c.put(29, 6, '#8a6a4a');
    for (const [x, y] of [[9, 1], [9, 0], [10, 0], [20, 1], [21, 0]]) c.put(x, y, BARK.fill);                               // snapped twigs
    snowOn(c, 3, 3);
    return outline(c);
}
function bump ()
{
    const c = canvas(16, 6);
    ellipse(c, 7.5, 6, 7.5, 5, SNOW, 4);
    for (let x = 3; x < 12; x += 4) c.put(x, 3, '#ffffff');
    return outline(c);
}
/** A low spruce bough (30 × 10): the one the snow cap falls from. */
function bough (w = 30)
{
    const c = canvas(w, 10);
    for (let x = 0; x < w; x++) c.put(x, 5 + Math.round(Math.sin(x / w * Math.PI) * 1), BARK.fill);        // the twig
    for (let x = 0; x < w - 2; x++) {
        const sag = Math.round(Math.sin(x / w * Math.PI) * 1);
        for (let y = 5; y < 8 + (x % 3 === 0 ? 2 : x % 3 === 1 ? 1 : 0) - (x > w - 6 ? 1 : 0); y++) c.put(x, y + sag, y > 6 ? NEEDLES.dark : NEEDLES.fill);
        if (x % 4 === 1) c.put(x, 9 + sag, NEEDLES.dark);
    }
    snowOn(c, 3, 5);
    return outline(c);
}
/**
 * The thing to duck under (2026-12-18, it was a low bough, which looked jumpable): a young spruce bowed over the track by
 * its load of snow. Two images on the same anchor column (SLED_ART.BRANCH in constants.ts): the trunk (`bowed-trunk`, behind the track,
 * dimmed; its bottom row on the ground) and the crown (`bowed`, in front of the cat; its bottom row = the clearance line):
 * the crown is as tall as the obstacle reaches (higher than a jump), its hanging branches ragged at the bottom.
 */
function bowedCrown ()
{
    const W = 46, H = 50, B = H - 1;
    const c = canvas(W, H);
    // The bottom edge rises toward the uphill (left) side, where the tiers hang short: the track runs down to the right.
    const bottomAt = x => B - Math.round(Math.max(0, 22 - x) * 0.55) - Math.round(Math.max(0, x - 40) * 1.2);
    // Tiers hanging one over the next, wider and a little further right going down; drawn lowest first, so each upper
    // tier's shaded lower edge lies over the one below and the snow shows on the tips sticking out.
    const TIERS = [[17, 9, 10, 6], [19, 17, 14, 7], [21, 26, 17, 8], [23, 35, 19, 8], [24, 43, 20, 6]];
    for (let k = TIERS.length - 1; k >= 0; k--) { const [x, y, rx, ry] = TIERS[k]; ellipse(c, x, y, rx, ry, NEEDLES, 60 + k, 0.55); }
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (y > bottomAt(x) || (y === bottomAt(x) && hash(x, 52) < 0.4)) c.data[(y * W + x) * 4 + 3] = 0;   // clear gap, ragged tips
    snowOn(c, 5, 53);
    for (let y = 3; y < H; y++) for (let x = 0; x < W; x++) if (c.get(x, y) > 200 && c.get(x, y - 2) === 0 && hash(x, y, 54) < 0.8) { c.put(x, y - 1, SNOW.fill); c.put(x, y - 2, SNOW.light); }
    for (const x of [9, 15, 22, 29, 35, 41]) { const y = bottomAt(x); if (c.get(x, y - 1) > 200) for (let k = 0; k < 1 + (x % 3); k++) c.put(x, y - k, SNOW.dark); }   // clumps hanging off
    return outline(c);
}
function bowedTrunk ()
{
    const c = canvas(64, 66), G = 65;
    limb(c, 8, G, 11, 40, 6, 5, BARK); limb(c, 11, 40, 19, 21, 5, 4, BARK); limb(c, 19, 21, 32, 12, 4, 3, BARK); limb(c, 32, 12, 42, 16, 3, 2, BARK);
    for (const [x, y, dx, dy] of [[10, 48, -6, 4], [11, 38, -5, 3], [14, 30, -5, 1]]) limb(c, x, y, x + dx, y + dy, 2, 1, NEEDLES);   // a few bare-ish sprigs
    snowOn(c, 3, 56);
    outline(c);
    for (let i = 0; i < c.data.length; i += 4) { c.data[i] *= 0.62; c.data[i + 1] *= 0.62; c.data[i + 2] *= 0.67; }   // behind the track
    return c;
}
/** A snowy spruce, `h` tall: a straight trunk, tiers of drooping branches loaded with snow, the left edges lit. */
function spruce (w, h, seed)
{
    const c = canvas(w, h), cx = w / 2 - 0.5;
    for (let y = 8; y < h; y++) for (let dx = -1; dx <= 1; dx++) c.put(cx + dx, y, dx < 0 ? BARK.light : BARK.dark);
    const n = Math.max(3, Math.round(h / 14));
    for (let k = 0; k < n; k++) {
        const top = Math.round(k * (h - 10) / n), bottom = Math.round(top + (h - 6) / n * 1.6), half = (w / 2 - 1) * (k + 1.5) / (n + 0.5);
        for (let y = top; y <= Math.min(bottom, h - 4); y++) {
            const t = (y - top) / (bottom - top), half2 = Math.max(1, half * Math.pow(t, 0.8));
            for (let x = -half2; x <= half2; x++) {
                if (Math.abs(x) > half2 - 1.5 && hash(Math.round(cx + x), y, seed) < 0.4) continue;
                c.put(cx + x, y + Math.round(t * Math.abs(x) / half2 * 2), x < -half2 * 0.5 && (y + Math.round(x)) % 3 === 0 ? NEEDLES.light : x > half2 * 0.5 ? NEEDLES.dark : NEEDLES.fill);
            }
        }
    }
    snowOn(c, 3, seed);
    // Snow on the tiers' upper sides too: where a pixel has needles under air two rows up.
    for (let y = 3; y < h; y++) for (let x = 0; x < w; x++) if (c.get(x, y) > 200 && c.get(x, y - 2) === 0 && hash(x, y, seed, 9) < 0.55) c.put(x, y - 1, SNOW.fill);
    return outline(c);
}
// The snow cap (M16 step 6): the lump that falls and the pile it leaves.
function lump ()
{
    const c = canvas(16, 11);
    ellipse(c, 7.5, 6, 7, 4.6, SNOW, 6, 0.3);
    c.put(5, 3, '#ffffff'); c.put(9, 2, '#ffffff');
    return outline(c);
}
function pile ()
{
    const c = canvas(20, 8);
    ellipse(c, 9.5, 8, 9.5, 6, SNOW, 7, 0.35);
    for (const [x, y] of [[1, 6], [18, 6], [3, 4], [16, 5]]) c.put(x, y, SNOW.fill);
    return outline(c);
}

// ── Animals (frames side by side) ──────────────────────────────────────────────────────────────────────────────────────
// The hare (18 × 14, feet on the bottom row, facing left: toward the sled coming): 0 sitting up, ears high; 1, 2 hopping
// (stretched, gathered). White winter coat, dark ear tips, a pale grey back.
function hare (pose)
{
    const c = canvas(18, 14);
    const FUR = { fill: '#eef2f8', light: '#ffffff', dark: '#b4bccc' };
    if (pose === 0) {
        ellipse(c, 10, 10, 5, 3.6, FUR);                                    // body, haunch
        ellipse(c, 6, 6.5, 2.8, 2.4, FUR);                                  // head
        for (let y = 0; y < 5; y++) { c.put(7 - (y > 2 ? 0 : 1), y, y < 1 ? '#2a2630' : FUR.fill); c.put(8, y + 1, y < 1 ? '#2a2630' : FUR.dark); }   // ears
        c.put(4, 6, '#2a2630'); c.put(3, 7, '#d8a0b0');                     // eye, nose
        for (const x of [6, 7]) c.put(x, 13, FUR.dark);                     // front paws
        c.put(15, 9, '#ffffff'); c.put(16, 9, '#ffffff');                   // the scut
        return outline(c);
    }
    const s = pose === 1;
    ellipse(c, 9, s ? 8 : 9, s ? 6 : 4.5, s ? 2.6 : 3.4, FUR);
    ellipse(c, 3.5, s ? 6.5 : 7.5, 2.5, 2.2, FUR);
    for (let k = 0; k < 4; k++) { c.put(5 + k, (s ? 4 : 5) - Math.round(k * 0.8), k > 2 ? '#2a2630' : FUR.fill); }      // ears laid back
    c.put(2, s ? 6 : 7, '#2a2630');
    if (s) { for (let k = 0; k < 3; k++) { c.put(1 - k * 0.5, 10 + k, FUR.dark); c.put(15 + k, 9 + k, FUR.fill); } }    // fore paws ahead, hind legs kicked back
    else { for (const x of [6, 8, 11, 13]) { c.put(x, 12, FUR.dark); c.put(x, 13, FUR.dark); } }
    c.put(s ? 15 : 13, s ? 7 : 7, '#ffffff');
    return outline(c);
}
// The deer (26 × 28, feet on the bottom row, facing left): 0 standing, head up and alert; 1, 2 bounding. Winter brown,
// a pale rump, a dark muzzle, small antlers.
function deer (pose)
{
    const c = canvas(26, 28);
    const COAT = { fill: '#8a6240', light: '#b08460', dark: '#5a3e2a' }, LEG = '#5a3e2a', PALE = '#e8dcc8';
    const lift = pose === 0 ? 0 : pose === 1 ? 3 : 1;
    ellipse(c, 14, 15 - lift, 8, 4.2, COAT);                                     // body
    for (let y = 0; y < 4; y++) c.put(21 + (y > 1 ? 1 : 0), 13 - lift + y, PALE);   // the pale rump
    const neckTop = pose === 0 ? 4 : 8;
    for (let y = neckTop; y <= 13 - lift; y++) for (let x = 6; x <= 8; x++) c.put(x + (y - neckTop) * 0.25, y, x === 6 ? COAT.light : COAT.fill);   // the neck
    ellipse(c, 5, neckTop, 3, 2.2, COAT);                                        // head
    c.put(2, neckTop + 1, '#2a2020'); c.put(3, neckTop + 1, '#2a2020');          // muzzle
    c.put(5, neckTop - 1, '#1a1418');                                            // eye
    for (const [x, y] of [[7, -2], [7, -3], [8, -4], [6, -4], [9, -3]]) c.put(x, neckTop + y, '#c8b498');      // antlers
    const legs = pose === 0 ? [[8, 0], [10, 0], [18, 0], [20, 0]] : pose === 1 ? [[5, -3], [7, -2], [22, 3], [24, 2]] : [[10, 1], [12, 1], [16, -1], [18, -1]];
    for (const [x, lean] of legs) {
        const top = 18 - lift, len = 27 - top;
        for (let k = 0; k <= len; k++) c.put(x + lean * k / len, top + k, k === len ? '#1a1418' : LEG);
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

// ── The story's props (M16 step 10) ──────────────────────────────────────────────────────────────────────────────────
// The old wooden signpost on the summit (22 × 30, its foot on the bottom row): a post, two boards pointing down the hill
// and back, snow on top of each.
function signpost ()
{
    const c = canvas(22, 30);
    for (let y = 4; y < 30; y++) for (let x = 10; x <= 11; x++) c.put(x, y, x === 10 ? WOOD.light : WOOD.dark);
    const board = (y, from, to, tip) => {
        for (let yy = y; yy < y + 5; yy++) for (let x = from; x <= to; x++) c.put(x, yy, yy === y ? WOOD.light : yy === y + 4 ? WOOD.dark : (x + yy) % 6 === 0 ? WOOD.dark : WOOD.fill);
        for (let k = 1; k <= 2; k++) for (let yy = y + k; yy < y + 5 - k; yy++) c.put(tip + (tip > to ? k - 1 : 1 - k), yy, WOOD.fill);
        for (let x = from; x <= to; x++) c.put(x, y - 1, x % 3 === 0 ? SNOW.light : SNOW.fill);
    };
    board(6, 4, 18, 19);                    // down the hill (right)
    board(14, 3, 16, 2);                    // back up (left)
    for (let x = 9; x <= 12; x++) c.put(x, 3, SNOW.fill);
    for (let x = 6; x <= 15; x++) c.put(x, 29, SNOW.dark);
    return outline(c);
}
// The pile of last autumn's leaves at the foot (44 × 14, its bottom on the bottom row): the sled stops in it.
function leaves ()
{
    const c = canvas(44, 14);
    const LEAF = ['#c0602a', '#d88a34', '#8a3a22', '#e0a848', '#6a4a2a'];
    for (let y = 0; y < 14; y++) for (let x = 0; x < 44; x++) {
        const dx = (x - 21.5) / 21.5, dy = (13.5 - y) / 12;
        const edge = 1 - dx * dx - hash(x, 31) / 9;
        if (dy * dy > edge || dy < 0) continue;
        c.put(x, y, LEAF[Math.floor(hash(x, y, 7) * LEAF.length)]);
    }
    for (const [x, y] of [[0, 13], [43, 13], [3, 11], [40, 12], [8, 7], [35, 8]]) c.put(x, y, LEAF[(x + y) % LEAF.length]);
    return outline(c);
}

const OUT = process.argv[2] ?? 'public/assets/own/sled';
mkdirSync(OUT, { recursive: true });
const ART = {
    sled: sled(), rock: rock(), stump: stump(), log: log(), bump: bump(), bowed: bowedCrown(), 'bowed-trunk': bowedTrunk(), 'cap-bough': bough(26),
    'spruce-tall': spruce(56, 112, 12), lump: lump(), pile: pile(),
    hare: sheet([hare(0), hare(1), hare(2)]), deer: sheet([deer(0), deer(1), deer(2)]),
    signpost: signpost(), leaves: leaves()
};
for (const [name, c] of Object.entries(ART)) {
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
