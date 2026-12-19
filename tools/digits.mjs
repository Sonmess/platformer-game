// Project-owned digits (and the capitals C, Č, Z, Ž) for the game's font. Run: `node tools/digits.mjs [outFile] [variant]`
// → public/assets/fonts/LostCatDigits.otf
//
// Pixelify Sans (the game's font, public/assets/fonts) draws "5" almost like "S", "0" exactly like "O" and "2" much like
// "Z". This builds a tiny font with only the digits 0–9 on Pixelify's own grid (5 × 7 design pixels, the same size,
// spacing and baseline), listed before Pixelify in the font family, so the browser takes the digits from here and every
// other character from Pixelify. Digits Pixelify draws well are copied as they are; the confusable ones are redrawn.
// Pixelify's capital Z is a "2" with a corner (it read "Luis Zuno" as "2uno"), so Z and Ž are drawn here too: a straight
// top, sharp corners and a clean diagonal, never mistaken for our flat-footed 2 with its round top. Pixelify's capital C
// is an O missing one pixel on the right (it read "Claude Code" as "0laude 0ode"), so C and Č are drawn here as well:
// wide open on the right, with flat arms.
// Needs the dev dependency opentype.js (MIT) to write the font file.
import { writeFileSync } from 'node:fs';
import opentype from 'opentype.js';

// Pixelify's grid, read from its outlines: units per em 1000, a design pixel 93 × ~91.9 units, the glyph box starting
// at x 60 and y -12, digits 586 units wide (1: 404).
const UPEM = 1000, CELL_W = 93, CELL_H = 643 / 7, X0 = 60, Y0 = -12, ADVANCE = 586, ASCENDER = 920, DESCENDER = -280;

// Each digit top row first, '#' = a pixel. `pixelify` are Pixelify's own shapes (kept), the rest redrawn.
const PIXELIFY = {
    0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    1: ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
    2: ['.###.', '#...#', '....#', '.###.', '#....', '#...#', '.###.'],
    3: ['.###.', '#...#', '....#', '.###.', '....#', '#...#', '.###.'],
    4: ['...##', '..#.#', '.#..#', '#...#', '#####', '....#', '....#'],
    6: ['.###.', '#...#', '#....', '####.', '#...#', '#...#', '.###.'],
    7: ['.###.', '#...#', '....#', '....#', '....#', '....#', '....#'],
    8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '#...#', '.###.']
};
// The redrawn ones: a "5" with a flat top and a sharp corner (never an S), a "2" that ends in a flat foot (never a Z),
// and a "0" narrower than the O with a mark inside (a dot, or a slash).
const OWN = {
    5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    zeroDot: ['.###.', '#...#', '#...#', '#.#.#', '#...#', '#...#', '.###.'],
    zeroSlash: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.']
};
// Capital letters drawn here (the same grid). Ž and Č = the letter under a caron of half-size pixels, placed as Pixelify
// places its carons (Š), so they sit like the other accented capitals.
const LETTERS = {
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####']
};
const CARON = [[220, 751, 275, 806], [311, 751, 366, 806], [265, 705, 321, 760]];      // x1, y1, x2, y2 in font units
// Variants (for choosing): which digits are redrawn.
const VARIANTS = {
    five: { ...PIXELIFY, 5: OWN[5] },
    dot: { ...PIXELIFY, 5: OWN[5], 2: OWN[2], 0: OWN.zeroDot },
    slash: { ...PIXELIFY, 5: OWN[5], 2: OWN[2], 0: OWN.zeroSlash }
};

/** A rectangle into the path (clockwise, as CFF outlines want). */
function rect (path, x1, y1, x2, y2)
{
    path.moveTo(Math.round(x1), Math.round(y1));
    path.lineTo(Math.round(x1), Math.round(y2));
    path.lineTo(Math.round(x2), Math.round(y2));
    path.lineTo(Math.round(x2), Math.round(y1));
    path.close();
}

/** A glyph from its rows: each horizontal run of pixels one rectangle; `extra` = more rectangles (a caron). */
function glyphOf (ch, rows, name = `digit${ch}`, extra = [])
{
    const path = new opentype.Path();
    rows.forEach((row, r) => {
        const yTop = Y0 + (rows.length - r) * CELL_H, yBottom = yTop - CELL_H;
        for (let c = 0; c < row.length;) {
            if (row[c] !== '#') { c++; continue; }
            let end = c;
            while (row[end + 1] === '#') end++;
            rect(path, X0 + c * CELL_W, yBottom, X0 + (end + 1) * CELL_W, yTop);
            c = end + 1;
        }
    });
    for (const r of extra) rect(path, ...r);
    const narrow = rows[0].length < 5;
    return new opentype.Glyph({ name, unicode: ch.charCodeAt(0), advanceWidth: narrow ? 404 : ADVANCE, path });
}

const out = process.argv[2] ?? 'public/assets/fonts/LostCatDigits.otf';
const variant = process.argv[3] ?? 'dot';
const shapes = VARIANTS[variant];
if (!shapes) throw new Error(`unknown variant ${variant}: ${Object.keys(VARIANTS).join(', ')}`);
const notdef = new opentype.Glyph({ name: '.notdef', advanceWidth: ADVANCE, path: new opentype.Path() });
const font = new opentype.Font({
    familyName: 'LostCatDigits', styleName: 'Regular', unitsPerEm: UPEM, ascender: ASCENDER, descender: DESCENDER,
    glyphs: [notdef, ...'0123456789'.split('').map(d => glyphOf(d, shapes[d])),
        glyphOf('C', LETTERS.C, 'C'), glyphOf('Č', LETTERS.C, 'Ccaron', CARON),
        glyphOf('Z', LETTERS.Z, 'Z'), glyphOf('Ž', LETTERS.Z, 'Zcaron', CARON)]
});
writeFileSync(out, Buffer.from(font.toArrayBuffer()));
console.log(out, variant);
