// Overview maps of every level for tuning them (dev tools, 2026-12-09), drawn by the running dev game:
//   npm run dev        (in another terminal; the maps read the levels through the test API)
//   node tools/level-maps.mjs            → tools/out/maps/L1-forest.png … (every level)
//   node tools/level-maps.mjs hill       → only that level (an id or a number)
// One image per level, one band per section (src/core/sections.ts: A = start → first checkpoint, B = → second, …), each
// with a column ruler (a number every 5 columns) and row numbers, so a place can be named "L1-C st. 152 r. 9", the same
// as the in-game overlay (G) shows. Platform levels: their real tiles with markers for the objects (enemies with their
// patrol range, feathers with their value, platforms, crumbles, climbables, secrets, scenes…). The river and the bear's
// run: a schematic from above (along → right, across → down) with the route's things.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const DEV = 'http://localhost:8080';
const OUT = 'tools/out/maps';
const MAX_LEVELS = 20;
const only = process.argv[2] ?? null;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.on('pageerror', e => console.error('page error:', e.message));
try {
    await page.goto(DEV + '/');
} catch {
    console.error(`The dev server is not running at ${DEV}: start it with "npm run dev" first.`);
    process.exit(1);
}
for (let n = 1; n <= MAX_LEVELS; n++) {
    await page.goto(`${DEV}/?play=${n}`);
    await page.waitForFunction(() => ['Game', 'River', 'Chase'].includes(window.__game?.getState().scene ?? ''));
    const info = await page.evaluate(() => {
        const s = window.__game.getState();
        const scene = window.__game.game.scene.getScene(s.scene);
        return { level: s.levelNumber, scene: s.scene, id: scene.def.id };
    });
    if (info.level !== n) break;                    // past the last level (?play clamps)
    if (only && only !== info.id && only !== String(n)) continue;
    const dataUrl = await page.evaluate(drawLevel);
    const file = `${OUT}/L${n}-${info.id}.png`;
    writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(file);
}
await browser.close();

/** Runs in the page: draws the level being played into a canvas and returns it as a PNG data URL. */
function drawLevel ()
{
    const S = 2;                                    // image px per game px
    const T = 16;                                   // tile px
    const FONT = 'Consolas, "DejaVu Sans Mono", monospace';
    const C = {
        back: '#1c2028', band: '#262b35', text: '#f0f0f0', dim: '#9aa3b5', grid: 'rgba(255,255,255,0.07)',
        border: '#ffd040', enemy: '#ff5050', hazard: '#ff9a3c', platform: '#e0b070', climb: '#6ad06a', secret: '#ffe680',
        story: '#c48cff', zone: '#7ac8ff', checkpoint: '#ff9a3c', goal: '#60e080', yarn: '#ff80c0', fish: '#ffd040',
        feather: { 1: '#5aa8ff', 5: '#d8dce8', 10: '#ffcc33' }
    };
    const s = window.__game.getState();
    const sceneKey = s.scene;
    const g = window.__game.game.scene.getScene(sceneKey);
    const level = s.levelNumber;
    const letter = i => String.fromCharCode(65 + i);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = (px, bold = false) => `${bold ? 'bold ' : ''}${px}px ${FONT}`;
    const text = (t, x, y, color = C.text, px = 11, align = 'left', base = 'alphabetic') => {
        ctx.font = font(px); ctx.textAlign = align; ctx.textBaseline = base;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(t, x, y);
        ctx.fillStyle = color; ctx.fillText(t, x, y);
    };
    return sceneKey === 'Game' ? platformMap() : routeMap();

    // ── platform levels ─────────────────────────────────────────────────────────────────────────────────────────
    function platformMap ()
    {
        const map = g.map;
        const cols = map.width, rows = map.height;
        const starts = [...g.sectionStarts].sort((a, b) => a - b);
        const edges = [0, ...starts.map(x => Math.floor(x / T)), cols];     // a section starts with its checkpoint's column
        const objects = map.objects.flatMap(l => l.objects);
        const layers = map.layers;
        const tileAt = (layer, x, y) => layer.data[y]?.[x];
        // One band per section: its columns, and on a tall level only the rows that matter (it is mostly sky above and
        // solid rock below): from the highest tile or object down to a little under the lowest floor.
        const solid = (x, y) => layers.some(l => (tileAt(l, x, y)?.index ?? -1) >= 0);
        const bands = edges.slice(0, -1).map((c0, i) => {
            const c1 = edges[i + 1];
            let top = rows, bottom = -1;
            for (let x = c0; x < c1; x++) for (let y = 0; y < rows; y++) {
                if (!solid(x, y)) continue;
                top = Math.min(top, y);
                if (y === 0 || !solid(x, y - 1)) bottom = Math.max(bottom, y);     // a floor: empty above it
            }
            for (const o of objects) {
                if (['owl-sky', 'wind', 'arena'].includes(o.type)) continue;      // sky-high zones: they would keep all the sky
                const ox = Math.floor(o.x / T);
                if (ox < c0 || ox >= c1) continue;
                top = Math.min(top, Math.floor(o.y / T)); bottom = Math.max(bottom, Math.floor((o.y + (o.height ?? 0)) / T));
            }
            const PAD = 2;
            if (rows <= 24) { top = 0; bottom = rows - 1; }
            else { top = Math.max(0, top - PAD); bottom = Math.min(rows - 1, bottom + PAD); }
            return { i, c0, c1, r0: top, r1: bottom };
        });
        const MARGIN_COLS = 2;                         // a little of the neighbours, faded, on each side
        const LEFT = 34, HEAD = 22, RULER = 16, GAP = 18, LEGEND = 40;
        const bandW = b => (b.c1 - b.c0 + 2 * MARGIN_COLS) * T * S;
        const bandH = b => HEAD + RULER + (b.r1 - b.r0 + 1) * T * S;
        canvas.width = LEFT + Math.max(...bands.map(bandW)) + 10;
        canvas.height = LEGEND + bands.reduce((h, b) => h + bandH(b) + GAP, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = C.back; ctx.fillRect(0, 0, canvas.width, canvas.height);
        legend(`L${level} ${s.levelName} · ${cols} × ${rows} · úseky ${letter(0)}–${letter(bands.length - 1)} (od checkpointu po checkpoint)`, platformLegend());

        let y0 = LEGEND;
        for (const b of bands) {
            const x0 = LEFT, colFrom = b.c0 - MARGIN_COLS, colTo = b.c1 + MARGIN_COLS;
            const px = c => x0 + (c - colFrom) * T * S;               // column → image x
            const top = y0 + HEAD + RULER;
            const py = r => top + (r - b.r0) * T * S;                 // row → image y
            text(`L${level}-${letter(b.i)}   st. ${b.c0}–${b.c1 - 1}${b.i === 0 ? '   (štart)' : '   (od checkpointu na st. ' + b.c0 + ')'}`, x0, y0 + 15, C.border, 14);
            ctx.save();
            ctx.beginPath(); ctx.rect(px(Math.max(0, colFrom)), top, (Math.min(cols, colTo) - Math.max(0, colFrom)) * T * S, (b.r1 - b.r0 + 1) * T * S); ctx.clip();
            ctx.fillStyle = C.band; ctx.fillRect(px(colFrom), top, (colTo - colFrom) * T * S, (b.r1 - b.r0 + 1) * T * S);
            // Tiles: decor behind, ground over it.
            for (const l of layers) for (let y = b.r0; y <= b.r1; y++) for (let x = Math.max(0, colFrom); x < Math.min(cols, colTo); x++) {
                const t = tileAt(l, x, y);
                if (!t || t.index < 0) continue;
                const ts = map.tilesets.find(set => set.containsTileIndex(t.index));
                if (!ts) continue;
                const src = ts.getTileTextureCoordinates(t.index);
                ctx.drawImage(ts.image.getSourceImage(), src.x, src.y, T, T, px(x), py(y), T * S, T * S);
            }
            // Grid.
            ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
            for (let x = colFrom; x <= colTo; x++) { ctx.beginPath(); ctx.moveTo(px(x) + 0.5, top); ctx.lineTo(px(x) + 0.5, py(b.r1 + 1)); ctx.stroke(); }
            for (let y = b.r0; y <= b.r1 + 1; y++) { ctx.beginPath(); ctx.moveTo(px(colFrom), py(y) + 0.5); ctx.lineTo(px(colTo), py(y) + 0.5); ctx.stroke(); }
            // Objects.
            for (const o of objects) drawObject(o, wx => x0 + (wx / T - colFrom) * T * S, wy => top + (wy / T - b.r0) * T * S);
            // The neighbours' columns, faded.
            ctx.fillStyle = 'rgba(28,32,40,0.6)';
            ctx.fillRect(px(colFrom), top, MARGIN_COLS * T * S, (b.r1 - b.r0 + 1) * T * S);
            ctx.fillRect(px(b.c1), top, MARGIN_COLS * T * S, (b.r1 - b.r0 + 1) * T * S);
            ctx.restore();
            // Section borders.
            ctx.strokeStyle = C.border; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
            for (const c of [b.c0, b.c1]) { if (c <= 0 || c >= cols) continue; ctx.beginPath(); ctx.moveTo(px(c), top - RULER); ctx.lineTo(px(c), py(b.r1 + 1)); ctx.stroke(); }
            ctx.setLineDash([]);
            // Ruler over the band, row numbers on the left.
            for (let x = Math.max(0, colFrom); x < Math.min(cols, colTo); x++) {
                const major = x % 5 === 0;
                ctx.fillStyle = major ? C.text : C.dim;
                ctx.fillRect(px(x), top - (major ? 7 : 3), 1, major ? 7 : 3);
                if (major) text(String(x), px(x) + T * S / 2, top - 6, C.text, 11, 'center');
            }
            for (let y = b.r0; y <= b.r1; y++) text(String(y), x0 - 4, py(y) + T * S / 2, y % 5 === 0 ? C.text : C.dim, 10, 'right', 'middle');
            y0 += bandH(b) + GAP;
        }
        return canvas.toDataURL('image/png');
    }

    function prop (o, name)
    {
        return (o.properties ?? []).find(p => p.name === name)?.value;
    }

    /** One Tiled object: its shape in the colour of its kind, and a short Slovak label. */
    function drawObject (o, X, Y)
    {
        const isPoint = o.point || (!o.width && !o.height && !o.polyline);
        const x = X(o.x), y = Y(o.y), w = (o.width ?? 0) * S, h = (o.height ?? 0) * S;
        const rect = (color, fill = 0.18, dash = null, lw = 2) => {
            ctx.fillStyle = hexA(color, fill); ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = color; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash);
            ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.setLineDash([]);
        };
        const dot = (color, r = 6) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.stroke(); };
        const label = (t, color, lx = x, ly = y - 9, align = 'center') => text(t, lx, ly, color, 11, align);
        switch (o.type) {
            case 'feather': {
                const v = Number(prop(o, 'value') ?? 1);
                dot(C.feather[v] ?? C.feather[1], v >= 10 ? 8 : v >= 5 ? 7 : 5);
                if (v > 1) label(String(v), C.feather[v] ?? C.text);
                return;
            }
            case 'yarn': dot(C.yarn, 8); label('klbko', C.yarn); return;
            case 'treasure': ctx.fillStyle = C.fish; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 9, y); ctx.fill(); label('rybka', C.fish, x, y - 12); return;
            case 'checkpoint': rect(C.checkpoint, 0.15); label('checkpoint', C.checkpoint, x + w / 2, y - 4); return;
            case 'goal': rect(C.goal, 0.2); label('cieľ', C.goal, x + w / 2, y - 4); return;
            case 'spawn': dot(C.goal, 7); label('štart', C.goal); return;
            case 'spikes': rect(C.hazard, 0.35); label('bodliaky', C.hazard, x + w / 2, y - 4); return;
            case 'hedgehog': case 'snake': case 'crow': {
                rect(C.enemy, 0.12, [5, 3]);
                label({ hedgehog: 'ježko', snake: 'had', crow: 'vrana' }[o.type], C.enemy, x + w / 2, y - 4);
                return;
            }
            case 'bat': case 'spider': case 'toad': case 'moths': case 'owl': case 'owlBoss': case 'owl-perch':
                dot(C.enemy, 7);
                label({ bat: 'netopier', spider: 'pavúk', toad: 'ropucha', moths: 'mole', owl: 'sova', owlBoss: 'sova (boss)', 'owl-perch': 'sova' }[o.type], C.enemy);
                return;
            case 'stalactite': ctx.fillStyle = C.hazard; ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 18); ctx.fill(); label('stalaktit', C.hazard, x, y - 4); return;
            case 'platform': rect(C.platform, 0.12, [3, 3]); label(`plošina (${prop(o, 'tiles') ?? 2})`, C.platform, x + w / 2, y - 4); return;
            case 'crumble': rect(C.platform, 0.45); label('padá', C.platform, x + w / 2, y - 4); return;
            case 'trunk': rect(C.climb, 0.25); label('kmeň', C.climb, x + w / 2, y - 4); return;
            case 'vine': rect(C.climb, 0.25); label('liana', C.climb, x + w / 2, y - 4); return;
            case 'secret': rect(C.secret, 0.15, [4, 3]); label(`tajné (vchod ${prop(o, 'entrance') ?? '?'})`, C.secret, x + w / 2, y - 4); return;
            case 'boulder': rect(C.secret, 0.3); label('balvan', C.secret, x + w / 2, y - 4); return;
            case 'web': rect(C.story, 0.2); label('pavučina', C.story, x + w / 2, y - 4); return;
            case 'scene': rect(C.story, 0.1, [2, 3], 1); label(`scéna ${prop(o, 'script') ?? ''}`, C.story, x + w / 2, y - 4); return;
            case 'cue': rect(C.story, 0.1, [2, 3], 1); label(`cue ${prop(o, 'cue') ?? ''}`, C.story, x + w / 2, y - 4); return;
            case 'arena': rect(C.enemy, 0.06, [8, 4], 1); label('aréna bossa', C.enemy, x + w / 2, y + 14); return;
            case 'owl-sky': rect(C.enemy, 0.08, [8, 4], 1); label('sova útočí', C.enemy, x + w / 2, y + 14); return;
            case 'cover': rect(C.climb, 0.12, [4, 4], 1); label('úkryt', C.climb, x + w / 2, y + 14); return;
            case 'wind': rect(C.zone, 0.12, [4, 4], 1); label(`vietor ${prop(o, 'dir') === 'right' ? '→' : '←'}`, C.zone, x + w / 2, y + 14); return;
            case 'glow': dot('#7affc8', 5); return;
            case 'hollow': dot(C.secret, 7); label('dutý strom', C.secret); return;
            case 'bird': dot(C.zone, 5); label('vtáčik', C.zone); return;
            case 'swarm': dot(C.story, 6); label('roj', C.story); return;
            case 'firefly-path': {
                if (!o.polyline) return;
                ctx.strokeStyle = hexA('#7affc8', 0.6); ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath();
                o.polyline.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(o.x + p.x), Y(o.y + p.y)));
                ctx.stroke(); ctx.setLineDash([]);
                return;
            }
            case 'place': case 'glint': case 'prop': case 'smoke': return;      // story and looks only
            default:
                if (isPoint) { dot(C.dim, 4); label(o.type || o.name, C.dim); } else { rect(C.dim, 0.08, [3, 3], 1); label(o.type || o.name, C.dim, x + w / 2, y - 4); }
        }
    }

    function platformLegend ()
    {
        return [['nepriatelia (obdĺžnik = trasa)', C.enemy], ['nebezpečenstvo', C.hazard], ['plošiny / padajúce', C.platform], ['šplhanie / úkryt', C.climb],
            ['pierko 1 / 5 / 10', C.feather[1]], ['klbko', C.yarn], ['tajné / rybka', C.secret], ['scény', C.story], ['checkpoint', C.checkpoint], ['cieľ', C.goal]];
    }

    // ── the river and the bear's run: a schematic from above ─────────────────────────────────────────────────────
    function routeMap ()
    {
        const route = g.route, things = route.things;
        const river = sceneKey === 'River';
        const starts = [...g.sectionStarts].sort((a, b) => a - b);
        const edges = [0, ...starts, route.length];
        const half = Math.max(60, ...things.map(t => Math.abs(t.x ?? 0) + (t.width ?? 0) / 2 + 10));
        const longest = Math.max(...edges.slice(1).map((e, i) => e - edges[i]));
        const K = 1500 / longest;                       // image px per z
        const H = 200, LEFT = 40, HEAD = 22, RULER = 16, GAP = 22, LEGEND = 40;
        const STEP = river ? 250 : 500, LABEL_EVERY = river ? 1000 : 2000;
        canvas.width = LEFT + Math.ceil(longest * K) + 40;
        canvas.height = LEGEND + (edges.length - 1) * (HEAD + RULER + H + GAP);
        ctx.fillStyle = C.back; ctx.fillRect(0, 0, canvas.width, canvas.height);
        legend(`L${level} ${s.levelName} · ${Math.round(route.length)} z · úseky ${letter(0)}–${letter(edges.length - 2)} (${river ? 'od bóje po bóju' : 'od checkpointu po checkpoint'}); hore = vľavo, dole = vpravo`, routeLegend());
        let y0 = LEGEND;
        for (let i = 0; i < edges.length - 1; i++) {
            const z0 = edges[i], z1 = edges[i + 1];
            const X = z => LEFT + (z - z0) * K;
            const top = y0 + HEAD + RULER;
            const Y = x => top + H / 2 + (x / half) * (H / 2);
            text(`L${level}-${letter(i)}   z ${Math.round(z0)}–${Math.round(z1)}${i === 0 ? '   (štart)' : river ? '   (od bóje)' : '   (od checkpointu)'}`, LEFT, y0 + 15, C.border, 14);
            ctx.fillStyle = river ? '#1d3150' : '#2c2a30'; ctx.fillRect(X(z0), top, (z1 - z0) * K, H);
            // Ruler.
            for (let z = Math.ceil(z0 / STEP) * STEP; z <= z1; z += STEP) {
                const major = z % LABEL_EVERY === 0;
                ctx.fillStyle = major ? C.text : C.dim; ctx.fillRect(Math.round(X(z)), top - (major ? 7 : 3), 1, major ? 7 : 3);
                ctx.fillStyle = C.grid; ctx.fillRect(Math.round(X(z)), top, 1, H);
                if (major) text(String(z), X(z), top - 6, C.text, 11, 'center');
            }
            // Special places along: the waterfall, the chute and the cave-in.
            const marks = [];
            if (route.falls) marks.push([route.falls.z, 'vodopád']);
            if (route.descent) marks.push([route.descent.slide, 'šmýkačka'], [route.descent.collapse, 'závál']);
            for (const [z, name] of marks) if (z >= z0 && z <= z1) {
                ctx.strokeStyle = C.zone; ctx.setLineDash([6, 4]); ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(X(z), top); ctx.lineTo(X(z), top + H); ctx.stroke(); ctx.setLineDash([]);
                text(name, X(z) + 4, top + H - 6, C.zone, 11);
            }
            for (const t of things) if (t.z >= z0 - 1 && t.z <= z1 + 1) drawThing(t, X, Y, top, H, half);
            y0 += HEAD + RULER + H + GAP;
        }
        return canvas.toDataURL('image/png');
    }

    function drawThing (t, X, Y, top, H, half)
    {
        const x = X(t.z), y = Y(t.x ?? 0);
        const across = w => (w / half) * (H / 2);
        const dot = (color, r = 6) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.stroke(); };
        const bar = (color, w) => { ctx.fillStyle = color; ctx.fillRect(x - 3, y - across(w) / 2, 6, across(w)); };
        const label = (s, color) => text(s, x, y - 10, color, 11, 'center');
        switch (t.type) {
            case 'feather': dot(C.feather[t.value] ?? C.feather[1], t.value >= 10 ? 7 : 5); if (t.h) label('↑', C.feather[t.value] ?? C.text); return;     // only reached in a jump
            case 'yarn': dot(C.yarn, 7); label('klbko', C.yarn); return;
            case 'buoy': case 'checkpoint':
                ctx.strokeStyle = C.checkpoint; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top + H); ctx.stroke();
                text(t.type === 'buoy' ? 'bója' : 'checkpoint', x + 4, top + 12, C.checkpoint, 11);
                return;
            case 'rock': dot('#a0a0a8', 8); label('kameň', '#c0c0c8'); return;
            case 'log': bar(C.platform, t.width ?? 40); label('kmeň', C.platform); return;
            case 'boulder': dot('#a0a0a8', 10); label('balvan', '#c0c0c8'); return;
            case 'pebbles': bar(C.hazard, t.width ?? 30); label('kamienky', C.hazard); return;
            case 'root': bar(C.climb, t.width ?? 30); label('koreň', C.climb); return;
            case 'crack': ctx.fillStyle = C.enemy; ctx.fillRect(x - 3, top, 6, H); text('puklina', x + 5, top + H - 6, C.enemy, 11); return;
            case 'stalactite': ctx.fillStyle = C.hazard; ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y - 7); ctx.lineTo(x, y + 9); ctx.fill(); label('stalaktit', C.hazard); return;
            case 'beaver': {
                const span = t.span ?? 80;
                ctx.strokeStyle = hexA(C.enemy, 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, Y((t.x ?? 0) - span / 2)); ctx.lineTo(x, Y((t.x ?? 0) + span / 2)); ctx.stroke();
                dot(C.enemy, 7); label('bobor', C.enemy); return;
            }
            case 'whirlpool': ctx.strokeStyle = C.zone; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, Math.max(8, across(t.radius ?? 40)), 0, Math.PI * 2); ctx.stroke(); label('vír', C.zone); return;
            case 'current': {
                const x1 = X(t.z + (t.length ?? 300));
                ctx.fillStyle = hexA(C.zone, 0.18); ctx.fillRect(x, top, x1 - x, H);
                text(`prúd ${t.dir > 0 ? 'doprava (dole)' : 'doľava (hore)'}`, x + 4, top + H - 18, C.zone, 11);
                return;
            }
            case 'shore': {
                const name = { hedgehog: 'ježko na brehu', beaver: 'bobor na brehu', deer: 'srnka na brehu' }[t.animal] ?? t.animal;
                text(name, x, t.side === 'left' || t.side < 0 ? top + 12 : top + H - 6, C.dim, 10, 'center');
                return;
            }
            case 'owl': return;
            default: dot(C.dim, 4); label(t.type, C.dim);
        }
    }

    function routeLegend ()
    {
        return [['nebezpečenstvo', C.enemy], ['prekážky', C.hazard], ['kmene', C.platform], ['vír / prúd', C.zone],
            ['pierko 1 / 5 / 10 (↑ = vo výskoku)', C.feather[1]], ['klbko', C.yarn], ['bója / checkpoint', C.checkpoint]];
    }

    function legend (title, items)
    {
        text(title, 8, 16, C.text, 13);
        let x = 8;
        for (const [name, color] of items) {
            ctx.fillStyle = color; ctx.fillRect(x, 24, 10, 10);
            text(name, x + 14, 33, C.dim, 11);
            ctx.font = font(11); x += 14 + ctx.measureText(name).width + 14;
        }
    }

    function hexA (hex, a)
    {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
    }
}
