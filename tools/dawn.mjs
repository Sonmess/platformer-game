// Project-owned props for the last level (level 5, the dawn), drawn procedurally. Run: `node tools/dawn.mjs [outDir]` →
// PNGs in public/assets/own/dawn/. A 1px dark outline is added around everything. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────
const hash = (...n) => {
    let h = 2166136261;
    for (const v of n) { h ^= v + 0x9e3779b9; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; }
    return ((h >>> 0) % 100000) / 100000;
};
const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const OUTLINE = '#15111d';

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
    frames.forEach((f, i) => f.data.copy(s.data, 0, 0, 0) || copyInto(s, f, i * w));
    return s;
}
function copyInto (dst, src, ox)
{
    for (let y = 0; y < src.h; y++) src.data.copy(dst.data, (y * dst.w + ox) * 4, y * src.w * 4, (y + 1) * src.w * 4);
}

const ellipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// ── The owl (the boss), from the side (24×24 frames, facing right, its feet on row 22): sitting, turning its head (a
// blink), hooting (wings up, beak open), flying (2), scared (ruffled), stuck (talons dug into the ground after a dive,
// wings up, dazed), hurt (eyes squeezed shut, feathers flying), asleep (level 1, M12); M15 step 6 (the hill's owl): swooping
// (wings swept back, talons thrust forward, eyes wide) and far (a dark silhouette gliding, wings spread, for circling high
// in the background) ────────────────────────────────────────────────
const OWL = { body: '#7a6a58', light: '#b8a488', dark: '#4a3e34', face: '#d8c8a8', eye: '#ffcf3a', pupil: '#120f18', beak: '#e0a040', wing: '#5e5044' };
function sideOwl (kind)
{
    if (kind === 'far') return farOwl();
    const c = canvas(24, 24), O = OWL;
    const swoop = kind === 'swoop', flying = kind === 'fly0' || kind === 'fly1' || swoop, cy = flying ? 12 : 13;
    // Body: an upright egg (lying forward in flight), barred breast on the front.
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
        const inBody = flying ? ellipse(x, y, 11, cy + 1, 8, 5) : ellipse(x, y, 11, cy + 2, 6, 8);
        if (!inBody) continue;
        const breast = x > 12 && (flying ? y > cy : true);
        c.put(x, y, breast ? (y % 3 === 0 ? O.light : O.face) : (x + y) % 4 === 0 ? O.dark : O.body);
    }
    // Head with a tuft; the face looks forward (right), or at us while it turns its head.
    const hx = flying ? 18 : 13, hy = flying ? 9 : 6, turn = kind === 'turn';
    for (let y = hy - 5; y <= hy + 5; y++) for (let x = hx - 6; x <= hx + 6; x++) if (ellipse(x, y, hx, hy, 5.5, 4.8)) c.put(x, y, O.body);
    c.put(hx - 3, hy - 5, O.dark); c.put(hx - 3, hy - 4, O.body);
    const fx = turn ? hx : hx + 2;
    for (let y = hy - 3; y <= hy + 3; y++) for (let x = fx - 3; x <= fx + 3; x++) if (ellipse(x, y, fx, hy, 3.4, 3)) c.put(x, y, O.face);
    const wide = kind === 'spot' || kind === 'scared' || swoop;
    if (turn) { c.put(fx - 1, hy - 1, O.dark); c.put(fx + 1, hy - 1, O.dark); }                 // a blink, looking at us
    else if (kind === 'hurt') { c.put(fx, hy - 1, O.dark); c.put(fx + 1, hy, O.dark); c.put(fx + 2, hy - 1, O.dark); }   // squeezed shut
    else if (kind === 'sleep') { c.put(fx, hy, O.dark); c.put(fx + 1, hy, O.dark); c.put(fx + 2, hy - 1, O.dark); }   // eyes shut, asleep (M12)
    else if (kind === 'stuck') { c.put(fx + 1, hy - 1, O.eye); c.put(fx + 1, hy, O.eye); c.put(fx + 2, hy, O.pupil); }  // dazed, looking down
    else {
        c.put(fx + 1, hy - 1, O.eye); c.put(fx + 1, hy, wide ? O.eye : O.pupil); if (wide) c.put(fx + 2, hy - 1, O.pupil);
    }
    c.put(fx + 3, hy + 1, O.beak); if (kind === 'spot') c.put(fx + 3, hy + 2, O.beak);
    // Wings (swept back and up in the swoop).
    if (swoop) {
        for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) c.put(Math.round(11 - k * 0.9) + j, cy - 2 - k, j === 0 ? O.dark : O.wing);
    } else if (flying || kind === 'spot' || kind === 'stuck' || kind === 'hurt') {
        const up = kind === 'fly0' || kind === 'spot' || kind === 'stuck' || kind === 'hurt';
        for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) c.put(4 + k, up ? cy - 3 - k + j : cy + 1 + Math.floor(k / 2) + j, j === 0 ? O.dark : O.wing);
    } else {
        for (let y = cy - 2; y < cy + 7; y++) c.put(6, y, O.dark), c.put(7, y, O.wing);
    }
    if (kind === 'scared') for (const [x, y] of [[3, 8], [20, 4], [2, 15], [21, 12]]) c.put(x, y, O.light);   // ruffled feathers flying off
    if (kind === 'hurt') for (const [x, y] of [[2, 6], [21, 3], [1, 13], [22, 10], [4, 2], [19, 17]]) { c.put(x, y, O.light); c.put(x + 1, y, O.face); }
    if (kind === 'stuck') for (const [x, y] of [[7, 22], [8, 21], [16, 22], [17, 21], [6, 23], [18, 23], [10, 23], [14, 23]]) c.put(x, y, '#6a4a32');   // clods kicked up
    if (kind === 'stuck') for (const [x, y] of [[6, 1], [12, 0], [19, 1]]) { c.put(x, y, '#fff0a0'); c.put(x - 1, y + 1, '#ffd24a'); c.put(x + 1, y + 1, '#ffd24a'); c.put(x, y + 2, '#fff0a0'); }   // dazed: stars
    // Feet gripping (sitting) or tucked (flying); in the swoop thrust forward and down, talons open.
    if (!flying) for (const dx of [-1, 1]) { c.put(11 + dx * 2, 22, O.beak); c.put(12 + dx * 2, 22, O.beak); }
    if (swoop) {
        for (const [x, y] of [[13, 17], [14, 18], [15, 19], [16, 19]]) { c.put(x, y, O.light); c.put(x - 1, y, O.face); }
        for (const [x, y] of [[17, 20], [18, 19], [17, 21], [16, 21], [19, 20]]) c.put(x, y, O.beak);
    }
    return outline(c);
}

/** The owl far off (M15 step 6): a dark silhouette gliding, wings spread wide, two eye glints (24×24, facing right). */
function farOwl ()
{
    const c = canvas(24, 24), D = '#2a2230', E = '#ffcf3a';
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (ellipse(x, y, 12, 13, 5, 3)) c.put(x, y, D);       // body
    for (let y = 8; y < 16; y++) for (let x = 14; x < 22; x++) if (ellipse(x, y, 17, 11, 3.5, 3)) c.put(x, y, D);   // head
    c.put(16, 8, D); c.put(15, 7, D);                                                                                // tuft
    for (let k = 0; k < 10; k++) {                                                                                   // wings, spread and bent
        const y = 11 - Math.round(Math.sin(k / 9 * Math.PI) * 3);
        for (const x of [10 - k, 13 + Math.round(k * 0.3)]) if (x !== 13 + Math.round(k * 0.3) || k < 3) { c.put(x, y, D); c.put(x, y + 1, D); }
    }
    for (let k = 0; k < 8; k++) c.put(2 + k, 13 + (k % 2), D);                                                       // trailing feathers
    for (let x = 4; x < 8; x++) c.put(x, 14, D);                                                                     // tail
    c.put(18, 10, E); c.put(19, 11, E);
    return outline(c);
}

/** The edge arrow's face (M15 step 6): owl eyes in the dark, a round head with tufts (14×12). */
function owlEyes ()
{
    const c = canvas(14, 12), D = '#1e1826', R = '#4a3c4a', E = '#ffcf3a', P = '#120f18';
    for (let y = 0; y < 12; y++) for (let x = 0; x < 14; x++) if (ellipse(x, y, 6.5, 6.5, 6.4, 5.2)) c.put(x, y, D);   // a round head
    for (const [x, y] of [[1, 1], [2, 2], [12, 1], [11, 2]]) c.put(x, y, D);                                         // small tufts, slanted out
    for (const cx of [3.5, 9.5]) for (let y = 3; y <= 9; y++) for (let x = 0; x < 14; x++) {                       // facial discs (rings)
        const d = Math.hypot(x - cx, y - 6);
        if (d > 2.2 && d <= 3.1) c.put(x, y, R);
    }
    for (const cx of [3, 9]) { c.put(cx, 5, E); c.put(cx + 1, 5, E); c.put(cx, 6, E); c.put(cx + 1, 6, P); }     // big golden eyes
    c.put(6, 7, '#e0a040'); c.put(7, 7, '#e0a040'); c.put(6, 8, '#e0a040');                                       // the hooked beak
    return outline(c);
}

// ── A boulder with a crack (32×32 frames): it closes a hidden room; each claw hit cracks it more (3 stages) ─────────
// A rounded block of warm grey stone with moss on top, lit from the right; the first frame already shows a thin crack
// (the hint), the next ones split it wider with chips missing.
function boulder (stage)
{
    const c = canvas(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const inside = ellipse(x, y, 15.5, 17, 15.5, 15) && y >= 2;
        if (!inside) continue;
        const light = ((x - 16) * 0.7 + (12 - y) * 0.5) / 16, n = hash(x >> 1, y >> 1, 21) * 0.3;
        const v = light + n;
        let col = v > 0.5 ? '#c8b8a8' : v > 0.1 ? '#a89888' : v > -0.3 ? '#887868' : '#6a5a4e';
        if (y < 9 && hash(x, y, 22) < 0.45 && ellipse(x, y, 14, 4, 13, 6)) col = y < 6 ? '#8ac860' : '#5a9a48';   // moss
        c.put(x, y, col);
    }
    // The crack: a zigzag down the middle, wider and branching with each hit; chips missing at stage 2.
    const zig = [[15, 6], [16, 9], [14, 12], [16, 15], [15, 18], [17, 21], [15, 24], [16, 27]];
    const len = stage === 0 ? 4 : zig.length;
    for (let k = 1; k < len; k++) {
        const [x0, y0] = zig[k - 1], [x1, y1] = zig[k];
        for (let t = 0; t <= 1; t += 0.2) {
            const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
            c.put(x, y, '#2a201c');
            if (stage >= 1) c.put(x + 1, y, '#3e3028');
            if (stage >= 2) c.put(x - 1, y, '#3e3028');
        }
    }
    if (stage >= 1) for (const [x, y] of [[13, 13], [12, 14], [11, 15], [18, 20], [19, 21], [20, 22]]) c.put(x, y, '#2a201c');     // branches
    if (stage >= 2) {
        for (const [x, y] of [[9, 8], [10, 8], [23, 25], [24, 25], [22, 26]]) c.put(x, y, '#2a201c');
        for (const [cx, cy] of [[6, 20], [26, 12]]) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) c.put(cx + x, cy + y, '#1e1612');   // chips out
    }
    return outline(c);
}

// ── Home: the cottage (112×104 frames: the door shut, the door open with warm light inside) and a little fence ─────
// A log cabin on a stone footing, a red shingle roof, a stone chimney on the right, a lit window with a cross and a
// flower box on the left of the door. The door's centre is at x 56 (COTTAGE.DOOR_X), its threshold on the bottom row.
const HOME = { log: '#8a5a38', logL: '#b07a4a', logD: '#5a3a24', end: '#c89a68', roof: '#b04838', roofL: '#d8684a', roofD: '#7a2e26',
    stone: '#9a9088', stoneL: '#c0b8ae', stoneD: '#6a625c', glow: '#ffd27a', glowL: '#fff2c0', door: '#6a4028', doorL: '#8a5a38', frame: '#3a2418' };
function cottage (open)
{
    const c = canvas(112, 104), H2 = HOME;
    // Chimney (behind the roof): stones up from the right side of the roof.
    for (let y = 4; y < 44; y++) for (let x = 82; x < 94; x++) c.put(x, y, (Math.floor(y / 4) + Math.floor(x / 6)) % 2 ? H2.stone : y % 4 === 0 ? H2.stoneD : H2.stoneL);
    for (let x = 80; x < 96; x++) { c.put(x, 3, H2.stoneD); c.put(x, 4, H2.stoneL); }
    // Walls: horizontal logs from y 48 to 96, round log ends at both corners.
    for (let y = 48; y < 96; y++) for (let x = 10; x < 102; x++) {
        const band = (y - 48) % 8;
        c.put(x, y, band === 0 ? H2.logD : band < 3 ? H2.logL : H2.log);
    }
    for (let k = 0; k < 6; k++) for (const ex of [8, 101]) for (let y = 49 + k * 8; y < 55 + k * 8; y++) for (let x = ex - 2; x <= ex + 2; x++) {
        if (ellipse(x, y, ex, 52 + k * 8, 3, 3)) c.put(x, y, Math.hypot(x - ex, y - 52 - k * 8) < 1.5 ? H2.logD : H2.end);
    }
    // Stone footing.
    for (let y = 96; y < 104; y++) for (let x = 6; x < 106; x++) c.put(x, y, (Math.floor(y / 4) + Math.floor(x / 7)) % 2 ? H2.stone : y === 96 ? H2.stoneL : H2.stoneD);
    // Roof: shingles in rows, overhanging the walls, a lit edge.
    for (let y = 14; y < 50; y++) {
        const half = 8 + (y - 14) * 1.35;
        for (let x = Math.round(56 - half); x <= Math.round(56 + half); x++) {
            if (x < 0 || x >= 112) continue;
            const row = Math.floor((y - 14) / 5), shift = row % 2 ? 4 : 0;
            c.put(x, y, y >= 47 ? H2.roofD : (x + shift) % 8 === 0 || (y - 14) % 5 === 4 ? H2.roofD : x > 56 ? H2.roofL : H2.roof);
        }
    }
    // The window (left of the door): warm light, a cross frame, a flower box.
    for (let y = 60; y < 78; y++) for (let x = 20; x < 40; x++) {
        const edge = x === 20 || x === 39 || y === 60 || y === 77, cross = x === 29 || x === 30 || y === 68;
        c.put(x, y, edge || cross ? H2.frame : (x + y) % 5 === 0 ? H2.glowL : H2.glow);
    }
    for (let x = 18; x < 42; x++) { c.put(x, 78, H2.logD); c.put(x, 79, H2.doorL); c.put(x, 80, H2.logD); }
    for (const [x, col] of [[21, '#ff8aa0'], [25, '#fff1a8'], [29, '#ff8aa0'], [33, '#fff1a8'], [37, '#ff8aa0']]) { c.put(x, 76, col); c.put(x, 77, '#4c9a44'); }
    // The door (centre x 56, threshold y 96): shut planks, or open — warm light inside, the door swung in, dark edge.
    for (let y = 62; y < 96; y++) for (let x = 46; x < 66; x++) {
        const arch = y < 66 && Math.hypot(x - 55.5, y - 66) > 10;
        if (arch) continue;
        const edge = x === 46 || x === 65 || (y < 66 && Math.hypot(x - 55.5, y - 66) > 9);
        if (edge) { c.put(x, y, H2.frame); continue; }
        if (open) c.put(x, y, x < 50 ? H2.door : (y + x) % 7 === 0 ? H2.glowL : H2.glow);
        else c.put(x, y, (x - 47) % 5 === 4 ? H2.logD : x > 60 ? H2.doorL : H2.door);
    }
    if (!open) { c.put(61, 80, H2.glow); c.put(61, 81, H2.stoneD); }                                    // the handle
    // A doorstep stone.
    for (let x = 44; x < 68; x++) { c.put(x, 96, H2.stoneL); c.put(x, 97, H2.stone); }
    return outline(c);
}
// The cat's bowl by the door (the epilogue, M12 step 10): a blue bowl with a white band, warm milk; two frames of steam
// (16×12, the bowl on the bottom rows; the steam drawn after the outline, see-through).
function bowl (frame)
{
    const c = canvas(16, 12), blue = '#3f6fc8', blueL = '#6f9ae6', blueD = '#2a4a8a', rim = '#e8eef8', milk = '#fff8ec';
    for (let x = 2; x < 14; x++) { c.put(x, 6, rim); c.put(x, 7, x > 3 && x < 12 ? milk : rim); }
    for (let y = 8; y < 11; y++) for (let x = 2 + (y - 8 > 1 ? 1 : 0); x < 14 - (y - 8 > 1 ? 1 : 0); x++) c.put(x, y, y === 9 ? rim : x < 5 ? blueL : x > 11 ? blueD : blue);
    for (let x = 4; x < 12; x++) c.put(x, 11, blueD);
    outline(c);
    const wisps = frame ? [[6, 4], [5, 3], [5, 2], [6, 1], [10, 4], [11, 3], [11, 2], [10, 1]] : [[5, 4], [6, 3], [6, 2], [5, 1], [11, 4], [10, 3], [10, 2], [11, 1]];
    for (const [x, y] of wisps) c.put(x, y, '#f4f0ea', 0.7);
    return c;
}
function fence ()
{
    const c = canvas(32, 16);
    for (const px of [3, 15, 27]) for (let y = 1; y < 16; y++) c.put(px, y, y === 1 ? '#d8b080' : px === 27 ? '#8a5a38' : '#b07a4a'), c.put(px + 1, y, '#8a5a38');
    for (const ry of [5, 10]) for (let x = 0; x < 32; x++) c.put(x, ry, '#b07a4a'), c.put(x, ry + 1, '#7a4a2c');
    return outline(c);
}

// ── PNG ─────────────────────────────────────────────────────────────────────────────────────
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

const OUT = process.argv[2] ?? 'public/assets/own/dawn';
mkdirSync(OUT, { recursive: true });
const ART = {
    owl: sheet(['sit', 'turn', 'spot', 'fly0', 'fly1', 'scared', 'stuck', 'hurt', 'sleep', 'swoop', 'far'].map(sideOwl)),
    'owl-eyes': owlEyes(),
    boulder: sheet([boulder(0), boulder(1), boulder(2)]),
    cottage: sheet([cottage(false), cottage(true)]),
    fence: fence(),
    bowl: sheet([bowl(0), bowl(1)])
};
for (const [name, c] of Object.entries(ART)) {
    writeFileSync(`${OUT}/${name}.png`, png(c));
    console.log(`${OUT}/${name}.png  ${c.w}×${c.h}`);
}
