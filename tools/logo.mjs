// The game's logo on the title screen (2026-12-15): the name in chunky pixel letters on two lines, a small word in the
// blue bird's blue over a big word in the cat's grey going to white (gold until 2026-12-16), with the blue bird sitting on the first letter and the cat sitting on the
// last ones, looking at each other. Slovak "Zatúlaná mačka", English "Lost Cat". Run: `node tools/logo.mjs`
// → public/assets/own/logo/logo-sk.png, logo-en.png (the letters), cat.png (the sitting cat, a sheet; the bird is the
//   game's own `bird` sheet from tools/sprites.mjs) and src/config/logoArt.ts (each logo's size and where the cat's and
//   the bird's feet go, in the logo's own pixels; the Title places the sprites there and animates them; a module, not
//   JSON, because Playwright loads the constants in Node, which wants an import attribute for JSON).
// Letters are built from cells (vertical strokes two cells wide, horizontal ones one), each cell `cell` px square, with
// the outer corners cut, a light top edge, a vertical ramp, an extruded shadow and a dark outline. No dependencies.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const INK = '#231a2b';          // outline (the sprites' outline colour)
const SHADOW = '#4a2a3e';       // the letters' extruded shadow
const RAMP = {                  // top edge, upper, middle, lower
    blue: ['#e4f4ff', '#a6dcff', '#6fb4f0', '#3b86d6'],     // the blue feather's light edge … the bird's blue
    gold: ['#fff6c8', '#ffe27a', '#ffc53d', '#f29a2e'],     // the menu's chosen colour (#ffe27a) in the middle (unused since 2026-12-16)
    grey: ['#e9e7ec', '#b9bcc6', '#dcdde3', '#f7f5f8']      // the cat's grey (#b9bcc6) at the top, white at the bottom
};

// ── Letters: rows of cells, '#' = filled ────────────────────────────────────────────────────────────────────────────
const GLYPHS = {
    A: ['.####.', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
    C: ['.####.', '##..##', '##....', '##....', '##....', '##..##', '.####.'],
    K: ['##..##', '##.##.', '####..', '###...', '####..', '##.##.', '##..##'],
    L: ['##...', '##...', '##...', '##...', '##...', '##...', '#####'],
    M: ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##'],
    N: ['##...##', '###..##', '####.##', '##.####', '##..###', '##...##', '##...##'],
    O: ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
    S: ['.####.', '##..##', '##....', '.####.', '....##', '##..##', '.####.'],
    T: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
    U: ['##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
    Z: ['######', '....##', '...##.', '..##..', '.##...', '##....', '######']
};
const ACCENTED = { Á: ['A', 'acute'], Ú: ['U', 'acute'], Č: ['C', 'caron'] };
// Accents in pixels of their own size (half a cell, at least 1), bottom row first sitting `MARK_GAP` px over the letter.
const MARKS = {
    acute: ['..##', '.##.', '##..'],
    caron: ['##..##', '.####.', '..##..']
};
const MARK_GAP = 1;

/**
 * Each logo: two words, the small one over the big one. `cell` px per cell, `bounce` = each letter's dy (px), `dx` = the
 * small word's offset from the big word's left edge, `gap` px between the words (from the small word's bottom to the
 * big word's top, its accents included). `bird`: on the small word's letter `on`, its feet `dx` px from that letter's
 * left edge; `cat`: on the big word's letter `on`, its feet's centre `dx` px from that letter's left edge.
 */
const LOGOS = {
    sk: {
        small: { text: 'ZATÚLANÁ', cell: 3, bounce: [0, 1, 0, -1], ramp: 'blue', depth: 2 },
        big: { text: 'MAČKA', cell: 5, bounce: [0, -1, 1, 0, -1], ramp: 'grey', depth: 3 },
        dx: -16, gap: 3,
        bird: { on: 0, dx: 1 }, cat: { on: 4, dx: 20 }
    },
    en: {
        small: { text: 'LOST', cell: 3, bounce: [0, 1, 0, -1], ramp: 'blue', depth: 2 },
        big: { text: 'CAT', cell: 6, bounce: [0, -1, 1], ramp: 'grey', depth: 3 },
        dx: 0, gap: 4,
        bird: { on: 0, dx: -1 }, cat: { on: 2, dx: 24 }
    }
};
const PAD = 1;                  // room for the outline round the letters

function layout ({ text, cell, bounce })
{
    let x = 0;
    const letters = [...text].map((ch, i) => {
        const [base, mark] = ACCENTED[ch] ?? [ch, null];
        const g = GLYPHS[base];
        if (!g) throw new Error(`no glyph for '${ch}'`);
        const l = { g, mark, x, dy: bounce[i % bounce.length], w: g[0].length * cell, h: g.length * cell };
        x += l.w + cell;
        return l;
    });
    const s = Math.max(1, Math.floor(cell / 2));
    const markH = letters.some(l => l.mark) ? Math.max(...letters.filter(l => l.mark).map(l => MARKS[l.mark].length)) * s + MARK_GAP : 0;
    return { letters, cell, w: x - cell, h: 7 * cell, markH, s };
}

/** Pixels of a word, its top-left at (ox, oy) (the letters' top, accents above it): [x, y, colour, isLetter]. */
function wordPixels (spec, wd, ox, oy)
{
    const ramp = RAMP[spec.ramp], out = [];
    for (const l of wd.letters) {
        const rows = l.g.length, cols = l.g[0].length, c = wd.cell;
        const on = (cx, cy) => cy >= 0 && cy < rows && cx >= 0 && cx < cols && l.g[cy][cx] === '#';
        for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
            if (!on(cx, cy)) continue;
            for (let py = 0; py < c; py++) for (let px = 0; px < c; px++) {
                const L = px === 0, R = px === c - 1, T = py === 0, B = py === c - 1;
                const cut = (L && T && !on(cx - 1, cy) && !on(cx, cy - 1)) || (R && T && !on(cx + 1, cy) && !on(cx, cy - 1)) ||
                    (L && B && !on(cx - 1, cy) && !on(cx, cy + 1)) || (R && B && !on(cx + 1, cy) && !on(cx, cy + 1));
                if (cut) continue;
                const t = (cy * c + py) / (rows * c);
                const edge = T && !on(cx, cy - 1);
                out.push([ox + l.x + cx * c + px, oy + l.dy + cy * c + py, edge ? ramp[0] : ramp[t < 0.45 ? 1 : t < 0.75 ? 2 : 3]]);
            }
        }
        if (l.mark) {
            const m = MARKS[l.mark], s = wd.s, mw = m[0].length * s;
            const mx = ox + l.x + Math.round((l.w - mw) / 2), my = oy + l.dy - MARK_GAP - m.length * s;
            m.forEach((row, y) => [...row].forEach((ch, x) => {
                if (ch !== '#') return;
                for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) out.push([mx + x * s + a, my + y * s + b, ramp[1]]);
            }));
        }
    }
    return out;
}

function drawLogo (def)
{
    const ws = layout(def.small), wb = layout(def.big);
    const bounceUp = wd => Math.max(0, ...wd.letters.map(l => -l.dy));
    const sy = PAD + ws.markH + bounceUp(ws), by = sy + ws.h + Math.max(...ws.letters.map(l => l.dy)) + def.small.depth + def.gap + wb.markH + bounceUp(wb);
    const sx = PAD + Math.max(0, def.dx), bx = PAD + Math.max(0, -def.dx);
    const w = Math.max(sx + ws.w, bx + wb.w) + PAD + 1;
    const h = by + wb.h + Math.max(...wb.letters.map(l => l.dy)) + def.big.depth + PAD;
    const px = new Array(w * h).fill(null);
    const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : undefined);
    const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };
    for (const [spec, wd, ox, oy] of [[def.small, ws, sx, sy], [def.big, wb, bx, by]]) {
        const pts = wordPixels(spec, wd, ox, oy);
        const mine = new Set(pts.map(([x, y]) => y * w + x));
        for (const [x, y] of pts) for (let d = 1; d <= spec.depth; d++) if (!mine.has((y + d) * w + x) && !at(x, y + d)) set(x, y + d, SHADOW);
        for (const [x, y, c] of pts) set(x, y, c);
    }
    // the outline
    const edge = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (at(x, y)) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy))) edge.push([x, y]);
    }
    for (const [x, y] of edge) set(x, y, INK);
    // Where the sprites' feet go: the top of the letter they sit on (its first row of cells), in logo pixels.
    const bl = ws.letters[def.bird.on], cl = wb.letters[def.cat.on];
    return {
        w, h, px,
        bird: { x: sx + bl.x + def.bird.dx, y: sy + bl.dy - 1 },
        cat: { x: bx + cl.x + def.cat.dx, y: by + cl.dy - 1 }
    };
}

// ── The cat, sitting, facing left (drawn facing right, mirrored), its tail hanging down the letter's side ────────────
// The game cat's palette and head (tools/sprites.mjs). Frames: sit, blink, tail flicked out, tail flicked out and up,
// meow (mouth open, tail up), and licking a front paw (head down a pixel, eyes shut, the near paw up at the mouth; the
// tongue out on one frame).
const CAT_PALETTE = { g: '#b9bcc6', d: '#7b7f8e', w: '#f1eef2', p: '#e893a6', e: '#5fcf6a', K: '#1a1a22', o: INK };
const CAT_HEAD = [
    'g.....g...',
    'gg...gg...',
    'gpg.gpg...',
    'ggggggggg.',
    'gggggeKggg',
    'gggggggggp',
    'gggggwwwww',
    '.ggwwwwww.',
    '..gwwww...'
];
const CAT_BODY = [              // rows 8..21 of the frame (before the 1 px pad), x from 0; the head sits at x 13
    '...........gggg',            // 8: the nape (the head's chin row overlaps from x 15)
    '..........ggggggg.wwww',
    '.........ggdgggggwwww',
    '........ggggggggwwww',
    '.......ggdggggggwwww',
    '......ggggggggggwwww',
    '.....ggdgggggggddgg',
    '....gggggggdgggddgg',
    '....gggggggggdgddgg',
    '....ggdggggggdgddgg',
    '....gggggggggdgddgg',
    '....gggggggggdgddgg',
    '....ggggggggdggddgg',
    '.....gggggggwwwwwwwww'        // 21: the seat; the hind paw, the far and near front paws
];
const SEAT = 21;                // the row the cat sits on (the letter's top is the next row)
const CAT_W = 25, CAT_H = 32;   // frame size, the 1 px pad for the outline included
// The tail: [x, y] points from the haunch's back down the letter's side, each drawn 2 px wide.
const TAIL_ROOT = [[3, 19], [2, 20], [2, 21], [2, 22], [2, 23], [2, 24]];
const TAILS = {
    hang: [...TAIL_ROOT, [2, 25], [2, 26], [3, 27], [3, 28], [4, 29]],
    out: [...TAIL_ROOT, [1, 25], [1, 26], [1, 27], [2, 28], [3, 29]],
    up: [...TAIL_ROOT, [1, 25], [0, 26], [0, 27], [0, 28], [1, 29], [2, 28]]
};
const BLINK_ROW = 'gggggddggg';
const MEOW_ROWS = { 6: 'gggggwwKKK', 7: '.ggwwwKKpK', 8: '..gwwwwKK.' };     // HEAD_MEOW's mouth (tools/sprites.mjs)
// Licking: the near front leg (x 17–18, rows 14–20) and its paw (row 21, x 18–20) leave the seat; a grey arm runs up the
// white chest to the white paw under the chin, edged in the outline colour where it meets the chest (or it would melt
// into it). [x, y, colour] drawn over the lowered head; `dy` moves the paw (0 = at the mouth, the tongue out).
const NEAR_LEG = [...Array.from({ length: 7 }, (_, i) => [[17, 14 + i], [18, 14 + i]]).flat(), [18, 21], [19, 21], [20, 21]];
const LICK_PAW = (dy) => [
    [17, 14, 'g'], [18, 14, 'g'], [18, 13, 'g'], [19, 13, 'g'], ...(dy ? [] : [[19, 12, 'g'], [20, 12, 'g']]),   // the arm
    [19, 10 + dy, 'o'], [19, 11 + dy, 'o'],                                                                 // its edge
    [20, 10 + dy, 'w'], [21, 10 + dy, 'w'], [22, 10 + dy, 'w'], [20, 11 + dy, 'w'], [21, 11 + dy, 'w'], [22, 11 + dy, 'w']  // the paw
];
const TONGUE = [[21, 9, 'p']];

function catFrame ({ blink = false, tail = TAILS.hang, mouth = null, headDy = 0, lift = null, extra = [] })
{
    const grid = Array.from({ length: CAT_H }, () => Array(CAT_W).fill('.'));
    const put = (x, y, c) => { x += 1; y += 1; if (x >= 0 && x < CAT_W && y >= 0 && y < CAT_H && c !== '.') grid[y][x] = c; };
    for (const [x, y] of tail) { put(x, y, 'g'); put(x + 1, y, 'g'); }
    CAT_BODY.forEach((row, i) => [...row].forEach((c, x) => put(x, 8 + i, c)));
    if (lift) for (const [x, y] of lift) grid[y + 1][x + 1] = '.';
    CAT_HEAD.forEach((row, y) => [...(mouth?.[y] ?? (blink && y === 4 ? BLINK_ROW : row))].forEach((c, x) => put(13 + x, y + headDy, c)));
    for (const [x, y, c] of extra) put(x, y, c);
    // the outline, then mirror (facing left)
    const filled = (x, y) => y >= 0 && y < CAT_H && x >= 0 && x < CAT_W && grid[y][x] !== '.';
    const out = grid.map((r, y) => r.map((c, x) => c !== '.' ? CAT_PALETTE[c] : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => filled(x + dx, y + dy)) ? INK : null));
    return out.map(r => r.reverse());
}
const CAT_FRAMES = { sit: 0, blink: 1, tailOut: 2, tailUp: 3, meow: 4, lickA: 5, lickB: 6 };
const lick = (dy, tongue) => catFrame({ blink: true, headDy: 1, lift: NEAR_LEG, extra: [...LICK_PAW(dy), ...(tongue ? TONGUE : [])] });
const CAT = [catFrame({}), catFrame({ blink: true }), catFrame({ tail: TAILS.out }), catFrame({ tail: TAILS.up }),
    catFrame({ mouth: MEOW_ROWS, tail: TAILS.up }), lick(0, true), lick(1, false)];

// ── PNG ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
function png (w, h, colourAt)
{
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = colourAt(x, y); if (c) rgba.set(hex(c), (y * w + x) * 4); }
    const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const OUT = 'public/assets/own/logo';
mkdirSync(OUT, { recursive: true });
const json = { cat: { frameWidth: CAT_W, frameHeight: CAT_H, feetY: SEAT + 2, frames: CAT_FRAMES } };
for (const [lang, def] of Object.entries(LOGOS)) {
    const logo = drawLogo(def);
    writeFileSync(`${OUT}/logo-${lang}.png`, png(logo.w, logo.h, (x, y) => logo.px[y * logo.w + x]));
    json[lang] = { width: logo.w, height: logo.h, bird: logo.bird, cat: logo.cat };
    console.log(`${OUT}/logo-${lang}.png  ${logo.w}×${logo.h}`);
}
writeFileSync(`${OUT}/cat.png`, png(CAT_W * CAT.length, CAT_H, (x, y) => CAT[Math.floor(x / CAT_W)][y][x % CAT_W]));
console.log(`${OUT}/cat.png  ${CAT.length} frames ${CAT_W}×${CAT_H}`);
writeFileSync('src/config/logoArt.ts', '// Written by tools/logo.mjs (run `node tools/logo.mjs`); do not edit by hand.\n' +
    `export const LOGO_ART = ${JSON.stringify(json, null, 4)} as const;\n`);
console.log('src/config/logoArt.ts');
