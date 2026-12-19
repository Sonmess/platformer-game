// Project-owned art for the night in the deep woods (level 5, M14 step 9), drawn procedurally. Run: `node tools/night.mjs
// [outDir]` → PNGs in public/assets/own/night/: the firefly, the toad, the spider, a moth, the glowing mushrooms (a small
// cluster and the big one of a checkpoint, each dull and lit), the spider web at the night's start (whole / torn), the hollow tree with the golden fish (dark / shown) and the
// firefly's portrait for the dialogues. The creatures get a 1px dark outline; what glows (the
// firefly, the moth) does not. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// ── Helpers (as in tools/dawn.mjs) ───────────────────────────────────────────────────────────
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const OUTLINE = '#0c0a12';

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

/** Frames side by side in one sheet. */
function sheet (frames)
{
    const w = frames[0].w, h = frames[0].h, s = canvas(w * frames.length, h);
    frames.forEach((f, i) => { for (let y = 0; y < h; y++) f.data.copy(s.data, (y * s.w + i * w) * 4, y * w * 4, (y + 1) * w * 4); });
    return s;
}

const ellipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// The firefly's colours: its sprite (the first two rows) and its portrait (below).
const PORTRAIT = {
    bodyShade: '#bcd468', face: '#eef8b0', faceLight: '#fdffe0', faceShade: '#c8dc78', antenna: '#7a8a3a', eye: '#22203a',
    halo: '#e8ff9a', wing: '#bcd6f0', wingRim: '#f6fcff', wingLow: '#d4e6f8', ray: '#d8ec8a', spark: '#fbffd6',
    core: '#ffffff', inner: '#fbffd8', light: '#eaf8a4', edge: '#cde67a', head: '#bcd270', headLight: '#d6e88e', eyes: '#1e2c22'
};

// ── The firefly (7×6, two frames: wings up / down): the portrait's little glowing spirit — pale yellow-green, a dark eye,
// an antenna, its tail brightest ──────────────────────────────────────────────────────────────────────────────────────
function firefly (frame)
{
    const c = canvas(7, 6);
    for (const [x, y] of [[2, 3], [3, 3], [4, 3]]) c.put(x, y, PORTRAIT.bodyShade);          // the body
    c.put(5, 3, PORTRAIT.face); c.put(6, 3, PORTRAIT.faceLight); c.put(5, 2, PORTRAIT.faceShade);   // the head
    c.put(6, 2, PORTRAIT.eye); c.put(6, 1, PORTRAIT.antenna);                                 // its eye, an antenna
    c.put(0, 3, '#f4ffb0'); c.put(1, 4, '#c8ff5a'); c.put(0, 4, '#c8ff5a'); c.put(1, 3, '#e8ff9a');     // the glowing tail
    const wing = frame === 0 ? [[2, 1], [3, 1], [3, 2], [4, 2], [2, 2]] : [[2, 4], [3, 5], [4, 4], [3, 4]];
    for (const [x, y] of wing) c.put(x, y, '#d8e4f4', 0.7);
    return c;
}

// ── The moth (5×4, two frames: wings open / shut): pale and dusty ────────────────────────────────────────────────────
function moth (frame)
{
    const c = canvas(5, 4);
    const pts = frame === 0
        ? [[0, 1, '#d8cca8'], [1, 1, '#efe4c4'], [3, 1, '#efe4c4'], [4, 1, '#d8cca8'], [1, 2, '#c8bc98'], [3, 2, '#c8bc98'], [2, 1, '#8a7a60'], [2, 2, '#8a7a60']]
        : [[1, 0, '#efe4c4'], [3, 0, '#efe4c4'], [1, 1, '#d8cca8'], [3, 1, '#d8cca8'], [2, 1, '#8a7a60'], [2, 2, '#8a7a60'], [2, 3, '#8a7a60']];
    for (const [x, y, col] of pts) c.put(x, y, col);
    return c;
}

// ── The toad (16×11, facing right, sitting on the bottom row): warty, olive-brown, a golden eye; puffed up (its throat
// swells: the warning before the tongue), flattened (scared, eyes shut) ─────────────────────────────────────────────────
const TOAD = { body: '#5a5a34', light: '#7c7a48', dark: '#3c3c24', wart: '#8e8a54', belly: '#b4ac78', throat: '#e4d898', eye: '#f2d24a', pupil: '#140f0c' };
function toad (kind)
{
    const c = canvas(16, 11), T = TOAD, flat = kind === 'scared', cy = flat ? 8 : 6.8, ry = flat ? 2.6 : 4.3;
    for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) {
        if (!ellipse(x, y, 7.5, cy, 6.8, ry) && !(y >= 9 && x >= 1 && x <= 13)) continue;            // the body, the haunches
        const back = y < cy - 1;
        c.put(x, y, y >= 10 ? T.dark : y >= cy + 1 && x > 3 && x < 12 ? T.belly : back && hash(x, y, 3) < 0.22 ? T.wart : back && hash(x, y, 4) < 0.12 ? T.dark : back ? T.light : T.body);
    }
    for (const [x, y] of [[2, 9], [3, 10], [1, 10]]) c.put(x, y, T.dark);                     // the haunch fold
    for (const [x, y] of [[11, 9], [12, 10], [13, 10]]) c.put(x, y, T.light);                 // a front foot
    const top = flat ? 6 : 3;                                                                  // the eye bump (eye on row 2)
    for (const [x, y] of [[10, top], [11, top], [12, top], [10, top - 1], [11, top - 1], [12, top - 1]]) c.put(x, y, T.light);
    if (flat) { c.put(11, top - 1, T.dark); c.put(12, top - 1, T.dark); }                       // eyes squeezed shut
    else { c.put(11, top - 1, T.eye); c.put(12, top - 1, T.pupil); }
    for (let x = 12; x < 15; x++) c.put(x, cy, T.dark);                                       // the mouth line
    if (kind === 'puff') {
        for (let y = 5; y < 11; y++) for (let x = 9; x < 16; x++) {
            if (ellipse(x, y, 12.5, 8, 3.2, 2.6)) c.put(x, y, ellipse(x, y, 12, 7.5, 1.5, 1) ? '#fff4c0' : T.throat);
        }
    }
    return outline(c);
}

// ── The spider (12×10, hanging from its thread at the top): a round abdomen, eight bent legs, two pale eyes; scared = a
// ball with its legs curled in ───────────────────────────────────────────────────────────────────────────────────────
const SPIDER = { body: '#2c2236', light: '#4a3c5a', mark: '#7a5a8a', leg: '#6a5884', eye: '#e8e0ff' };
function spider (kind)
{
    const c = canvas(12, 10), S = SPIDER, curled = kind === 'scared';
    if (!curled) {
        // Legs: four a side, each out to the knee (one row up), then down.
        for (const [y, out, down] of [[2, 3, 0], [3, 4, 1], [5, 4, 2], [6, 3, 3]]) for (const side of [-1, 1]) {
            const x0 = side < 0 ? 4 : 7;
            for (let k = 1; k <= out; k++) c.put(x0 + side * k, k === out ? y - 1 : y, S.leg);
            for (let k = 0; k <= down; k++) c.put(x0 + side * (out + 1), y + k, S.leg);
        }
    }
    for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) {
        const head = ellipse(x, y, 5.5, 2.5, 2, 2), belly = ellipse(x, y, 5.5, curled ? 6 : 6.5, curled ? 3.6 : 3, curled ? 3.2 : 3);
        if (!head && !belly) continue;
        c.put(x, y, belly && x < 5 && y < 6 ? S.light : S.body);
    }
    if (curled) for (const [x, y] of [[2, 4], [9, 4], [2, 7], [9, 7], [3, 9], [8, 9]]) c.put(x, y, S.leg);
    else for (const [x, y] of [[5, 6], [6, 6], [5, 8], [6, 8], [5, 7]]) c.put(x, y, S.mark);  // a mark on its back
    c.put(4, 3, S.eye); c.put(7, 3, S.eye);
    return outline(c);
}

// ── Glowing mushrooms: a cluster standing on the bottom centre; dull (dark caps, grey stems) or lit (bright teal caps
// with pale spots, glowing stems) ───────────────────────────────────────────────────────────────────────────────────────
const GLOW = {
    dark: { cap: '#2c3846', capL: '#3a4858', capD: '#1e2632', stem: '#3a3a44', spot: '#4a5a6a', gill: '#22222a' },
    lit: { cap: '#8ff5e4', capL: '#d0fff6', capD: '#4ac0b4', stem: '#d8efe4', spot: '#ffffff', gill: '#6ad8c8' }
};
const SMALL = { w: 16, h: 12, caps: [{ dx: -4, stem: 3, cap: 5 }, { dx: 1, stem: 5, cap: 7 }, { dx: 6, stem: 2, cap: 4 }] };
const BIG = { w: 36, h: 24, caps: [{ dx: -9, stem: 7, cap: 10 }, { dx: 2, stem: 12, cap: 15 }, { dx: 11, stem: 5, cap: 8 }] };
function mushrooms ({ w, h, caps }, lit)
{
    const c = canvas(w, h), P = lit ? GLOW.lit : GLOW.dark, cx = Math.floor(w / 2);
    caps.forEach((m, i) => {
        const x = cx + m.dx, top = h - m.stem, half = m.cap / 2, ch = Math.ceil(m.cap / 2);
        const sw = m.cap > 9 ? 2 : 1;                                                 // a thicker stem under a big cap
        for (let y = top; y < h; y++) for (let k = 0; k < sw; k++) c.put(x - k, y, k === 0 ? P.stem : P.gill);
        for (let y = top - ch; y < top; y++) for (let k = Math.floor(-half); k < Math.ceil(half); k++) {
            const t = (y - (top - ch) + 1) / ch, edge = Math.abs(k + 0.5) / half;
            if (edge > Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)) + 0.25) continue;       // a dome
            const spot = hash(k, y, i, 5) < 0.12 && t < 0.8;
            c.put(x + k, y, y === top - 1 ? P.gill : spot ? P.spot : k < 0 && t < 0.5 ? P.capL : edge > 0.75 ? P.capD : P.cap);
        }
    });
    return outline(c);
}

// ── The spider web (32×64, its bottom on the ground; M14 step 10): spokes from a hub, a spiral round it, silk threads
// up out of the picture to the branches; torn = the spokes on one side snapped, strands hanging ──────────────────────
function web (torn)
{
    const c = canvas(32, 64), silk = '#c8ccdc', hub = { x: 16, y: 26 };
    const line = (x0, y0, x1, y1, a = 0.75) => {
        const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
        for (let i = 0; i <= n; i++) c.put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, silk, a);
    };
    const spokes = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2 + 0.2);
    const reach = a => {                                   // to the picture's edge (the ground at the bottom)
        const dx = Math.cos(a), dy = Math.sin(a);
        const tx = dx > 0 ? (31 - hub.x) / dx : dx < 0 ? -hub.x / dx : Infinity, ty = dy > 0 ? (63 - hub.y) / dy : dy < 0 ? -hub.y / dy : Infinity;
        return Math.min(tx, ty);
    };
    spokes.forEach((a, i) => {
        const broken = torn && Math.cos(a) > -0.2;         // the claw tore the right-hand side
        const r = reach(a) * (broken ? 0.3 + hash(i, 7) * 0.2 : 1);
        line(hub.x, hub.y, hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r);
        if (broken) {                                      // the snapped end hangs down
            const ex = hub.x + Math.cos(a) * r, ey = hub.y + Math.sin(a) * r;
            line(ex, ey, ex + 1, ey + 6 + hash(i, 8) * 8, 0.55);
        }
    });
    for (let ring = 3; ring < 16; ring += 3) {              // the spiral, as rings between the spokes
        for (let k = 0; k < spokes.length; k++) {
            const a0 = spokes[k], a1 = spokes[(k + 1) % spokes.length] + (k === spokes.length - 1 ? Math.PI * 2 : 0);
            const mid = (a0 + a1) / 2;
            if (torn && Math.cos(mid) > -0.2) continue;
            const r = ring * (1 + (k % 2) * 0.05);
            line(hub.x + Math.cos(a0) * r, hub.y + Math.sin(a0) * r * 1.3, hub.x + Math.cos(a1) * r, hub.y + Math.sin(a1) * r * 1.3, 0.6);
        }
    }
    c.put(hub.x, hub.y, '#e8ecf8');
    return c;
}

// ── The firefly's portrait for the dialogues (40×40, two frames: quiet / talking): a spirit of light — no mouth, no cheeks,
// only two small dark eyes; long narrow see-through wings, the antennae thin rays fading out, the light gathered low in its
// body (the lantern), a soft glow round it. Talking, the glow swells and a few sparks show. (Chosen 2026-12-18 of three
// designs after the face with big eyes, cheeks and a mouth looked too childish.) ────────────────────────────────────────
function fireflyPortrait (talking)
{
    const P = PORTRAIT, c = canvas(40, 40), cx = 20, t = talking ? 1 : 0;
    const fill = (test, col) => {
        for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
            const k = test(x, y);
            if (k) c.put(x, y, typeof col === 'function' ? col(x, y) : col, typeof k === 'number' ? k : 1);
        }
    };
    /** An ellipse turned by `deg`: ≤ 1 inside. */
    const turned = (x, y, ex, ey, rx, ry, deg) => {
        const a = deg * Math.PI / 180, dx = x - ex, dy = y - ey;
        return ((dx * Math.cos(a) + dy * Math.sin(a)) / rx) ** 2 + ((-dx * Math.sin(a) + dy * Math.cos(a)) / ry) ** 2;
    };
    // The glow round it: four rings, brighter inward, the outermost dithered.
    const glowR = 19 + t * 2, glowA = 0.28 + t * 0.08;
    fill((x, y) => {
        const d = Math.hypot(x - cx, y - 25) / glowR, ring = Math.floor((1 - d) * 4);
        return d >= 1 || (ring === 0 && (x + y) % 2) ? 0 : glowA * (ring + 1) / 4;
    }, P.halo);
    for (const side of [-1, 1]) {                                                         // the wings, a bright rim
        const wx = cx + side * 9.5, deg = side * 28;
        fill((x, y) => turned(x, y, wx, 16, 3.2, 10, deg) <= 1 ? 0.5 : 0, (x, y) => turned(x, y, wx, 16, 3.2, 10, deg) > 0.55 ? P.wingRim : P.wing);
        fill((x, y) => turned(x, y, cx + side * 12, 28, 2.2, 5.5, -side * 40) <= 1 ? 0.4 : 0, P.wingLow);
    }
    for (const side of [-1, 1]) for (let k = 0; k < 11; k++) {                            // the antennae: rays fading out
        c.put(cx + side * (2 + k * 0.75), 12 - k + k * k * 0.03, P.ray, 1 - k * 0.07);
    }
    // The body: a teardrop, dimmer at the head, brightest low down.
    fill((x, y) => ellipse(x, y, cx, 20, 6.5, 8) || ellipse(x, y, cx, 27, 7.5 + t * 0.5, 7 + t * 0.5), (x, y) => {
        const low = Math.hypot((x - cx) / 7.5, (y - 28) / 7);
        if (low < 0.35 + t * 0.15) return P.core;
        if (low < 0.65 + t * 0.1) return P.inner;
        if (y < 18) return x < cx - 2 ? P.headLight : P.head;
        return low < 0.95 ? P.light : P.edge;
    });
    for (const side of [-1, 1]) {                                                         // the eyes: small dark almonds
        const ex = cx + side * 3;
        for (const [dx, dy, a] of [[0, 0, 1], [side, 0, 0.85], [0, 1, 0.9], [-side, 0, 0.55], [side, 1, 0.5]]) c.put(ex + dx, 17 + dy, P.eyes, a);
    }
    if (talking) for (const [x, y] of [[8, 33], [32, 34], [13, 38], [26, 38]]) c.put(x, y, P.spark, 0.8);
    return c;                                                                             // no outline: it glows
}

// ── The hollow tree (40×96, its foot at the bottom centre; M14 step 11): an old thick trunk, broken off at the top, roots
// spreading, moss; a hollow (its middle 34 px above the foot = HOLLOW.OPENING_Y) — pitch dark (frame 0) until a flash shows
// it, then its rim glints gold and a warm glow fills it (frame 1; the golden fish is drawn over it by the game) ─────────
const HOLLOW_ART = { bark: ['#1c1726', '#271f33', '#332a42', '#40364f'], moss: ['#1f3a33', '#2c5248'], rim: '#6c6aa4', dark: '#05040a',
    gold: '#ffd27a', glow: '#8a6a3a' };
function hollowTree (shown)
{
    const W = 40, H = 96, c = canvas(W, H), A = HOLLOW_ART, cx = 20, open = { x: 20, y: H - 34 };
    const half = y => 9 + Math.max(0, (y - (H - 18)) * 0.9) + Math.sin(y / 7) * 0.8;      // the trunk widens into roots
    for (let y = 6; y < H; y++) {
        const h = half(y), top = 6 + Math.round(Math.abs(Math.sin(y)) * 0);
        for (let x = Math.round(cx - h); x <= Math.round(cx + h); x++) {
            if (y < top) continue;
            const u = (x - (cx - h)) / (2 * h);                          // 0 left … 1 right
            const groove = (x * 3 + Math.floor(y / 5)) % 7 === 0;
            const col = groove ? A.bark[0] : u < 0.2 ? A.bark[3] : u < 0.55 ? A.bark[2] : u < 0.85 ? A.bark[1] : A.bark[0];
            c.put(x, y, col);
            if (u < 0.1 && hash(x, y, 31) < 0.5) c.put(x, y, A.rim, 0.5);  // moonlit left edge
        }
    }
    // The broken top: jagged splinters.
    for (let x = cx - 9; x <= cx + 9; x++) {
        const tip = 6 - Math.round(hash(x, 32) * 6);
        for (let y = tip; y < 8; y++) c.put(x, y, x < cx ? A.bark[3] : A.bark[1]);
    }
    // Moss on the bark and over the roots.
    for (let y = 10; y < H; y++) for (let x = 0; x < W; x++) {
        if (c.get(x, y) > 0 && hash(x, y, 33) < (y > H - 16 ? 0.35 : 0.08)) c.put(x, y, A.moss[hash(x, y, 34) < 0.5 ? 0 : 1]);
    }
    // The hollow.
    for (let y = open.y - 10; y <= open.y + 10; y++) for (let x = open.x - 8; x <= open.x + 8; x++) {
        if (!ellipse(x, y, open.x, open.y, 6.5, 9)) continue;
        const rim = !ellipse(x, y, open.x, open.y, 5, 7.5);
        if (rim) c.put(x, y, shown ? A.gold : A.bark[0], shown ? 0.85 : 1);
        else c.put(x, y, shown ? (ellipse(x, y, open.x, open.y + 2, 3.5, 5) ? A.glow : '#3a2c22') : A.dark);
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

const OUT = process.argv[2] ?? 'public/assets/own/night';
mkdirSync(OUT, { recursive: true });
const ART = {
    firefly: sheet([firefly(0), firefly(1)]),
    moth: sheet([moth(0), moth(1)]),
    'toad-sit': toad('sit'),
    'toad-puff': toad('puff'),
    'toad-scared': toad('scared'),
    'spider-hang': spider('hang'),
    'spider-scared': spider('scared'),
    'glow-small': sheet([mushrooms(SMALL, false), mushrooms(SMALL, true)]),
    'glow-big': sheet([mushrooms(BIG, false), mushrooms(BIG, true)]),
    web: sheet([web(false), web(true)]),
    hollow: sheet([hollowTree(false), hollowTree(true)]),
    'portrait-firefly': sheet([fireflyPortrait(false), fireflyPortrait(true)])
};
for (const [name, c] of Object.entries(ART)) {
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
