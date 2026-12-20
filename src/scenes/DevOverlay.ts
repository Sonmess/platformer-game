import Phaser, { Scene } from 'phaser';
import { DEV_TOOLS, GAME, TILE } from '../config/constants';
import { formatTime } from '../core/format';
import { state } from '../core/state';
import { sectionIndex, sectionLabel, sectionLetter, tileAt } from '../core/sections';
import { surfaceAt } from '../core/slope';
import type { Game } from './Game';
import type { River } from './River';
import type { Chase } from './Chase';

/** What the overlay shows (the test API reads it). `along` = the distance on the river / in the tunnel. */
export interface DevOverlayState
{
    shown: boolean;
    label: string | null;
    section: string | null;
    col: number | null;
    row: number | null;
    along: number | null;
    cursor: { col: number; row: number } | null;
    /** The sled ride's surface line (M16 step 2): how many points of it are drawn now (null: not a level with slopes). */
    surfacePoints: number | null;
    /**
     * The level's time as shown (2026-12-20): game time in the level, as on the results screen (cutscenes and the pause do
     * not count, it stops at the goal); after the level (results, game over, the Ending) its final time, e.g. "L9 · čas 3:41.2".
     */
    time: string | null;
}

export const devOverlay: DevOverlayState = { shown: false, label: null, section: null, col: null, row: null, along: null, cursor: null, surfacePoints: null, time: null };

const D = DEV_TOOLS;
const LEVEL_SCENES = ['Game', 'River', 'Chase'] as const;

/**
 * Dev only (never in the production build; launched by Preload): G toggles an overlay for tuning the levels — where the
 * cat is as "L1-C · st. 152 · r. 12" (level, section, tile column and the row of its feet), a column ruler along the
 * bottom with a number every five columns, a faint tile grid, the section borders (the checkpoints) with their letters,
 * and the tile under the mouse; the level's time in the bottom-right corner (after the level, over the next screen: its
 * final time). On the river and in the tunnel only the label (the distance along instead of a column) and the time.
 * `?grid` shows it from the start. Over every other scene (last in the scene list).
 */
export class DevOverlay extends Scene
{
    private gfx!: Phaser.GameObjects.Graphics;
    private label!: Phaser.GameObjects.Text;
    private cursorText!: Phaser.GameObjects.Text;
    private timeText!: Phaser.GameObjects.Text;
    private numbers: Phaser.GameObjects.Text[] = [];
    private letters: Phaser.GameObjects.Text[] = [];
    private pointerInside = false;

    constructor ()
    {
        super('DevOverlay');
    }

    create ()
    {
        devOverlay.shown = new URLSearchParams(location.search).has(D.GRID_PARAM);
        const style = (size: string) => ({ fontFamily: D.FONT_FAMILY, fontSize: size, color: D.COLOR, stroke: D.STROKE, strokeThickness: D.STROKE_WIDTH });
        this.gfx = this.add.graphics();
        this.label = this.add.text(0, 0, '', style(D.LABEL_FONT_SIZE)).setOrigin(0, 1);
        this.cursorText = this.add.text(0, 0, '', style(D.LABEL_FONT_SIZE)).setOrigin(0, 1);
        this.timeText = this.add.text(0, 0, '', style(D.LABEL_FONT_SIZE)).setOrigin(1, 1);
        const pool = (n: number) => Array.from({ length: n }, () => this.add.text(0, 0, '', style(D.FONT_SIZE)).setOrigin(0.5, 1).setVisible(false));
        this.numbers = pool(Math.ceil(GAME.WIDTH / TILE / D.RULER.NUMBER_EVERY) + 2);
        this.letters = pool(4).map(t => t.setFontSize(D.LABEL_FONT_SIZE).setColor(D.BORDER.LETTER_COLOR).setOrigin(0, 0));
        this.input.keyboard!.on(`keydown-${D.TOGGLE_KEY}`, (ev: KeyboardEvent) => { if (!ev.repeat) devOverlay.shown = !devOverlay.shown; });
        this.input.on(Phaser.Input.Events.POINTER_MOVE, () => { this.pointerInside = true; });
        this.input.on(Phaser.Input.Events.GAME_OUT, () => { this.pointerInside = false; });
    }

    update ()
    {
        this.gfx.clear();
        for (const t of [...this.numbers, ...this.letters]) t.setVisible(false);
        this.label.setVisible(false);
        this.cursorText.setVisible(false);
        this.timeText.setVisible(false);
        Object.assign(devOverlay, { label: null, section: null, col: null, row: null, along: null, cursor: null, surfacePoints: null, time: null });
        const key = LEVEL_SCENES.find(k => { const s = this.scene.get(k); return s.sys.isActive() || s.sys.isPaused(); });
        if (!key) {
            // Past a level (its results, game over, the last level's Ending): the time it took stays readable, in the
            // top-left corner (those screens keep their hints at the bottom).
            if (state.timeMs <= 0) return;
            devOverlay.time = `L${state.level} · ${D.TEXT.TIME} ${formatTime(state.timeMs)}`;
            if (devOverlay.shown) this.showTime(0, 'topLeft');
            return;
        }
        devOverlay.time = `${D.TEXT.TIME} ${formatTime(state.timeMs)}`;
        if (key === 'Game') this.platform(this.scene.get(key) as Game);
        else this.along(this.scene.get(key) as River | Chase, key);
    }

    /** A platform level: label, grid, ruler, section borders, the tile under the mouse. */
    private platform (g: Game): void
    {
        if (!g.player?.body || !g.map) return;
        // A section starts with the column its checkpoint stands in (as on the overview maps, tools/level-maps.mjs).
        const starts = g.sectionStarts.map(x => tileAt(x, TILE));
        const c = g.player.body.center, feet = g.player.body.bottom;
        const col = tileAt(c.x, TILE), row = tileAt(feet - 1, TILE);
        const section = sectionIndex(starts, col);
        Object.assign(devOverlay, { section: sectionLetter(section), col, row,
            label: `${sectionLabel(g.level, section)} · ${D.TEXT.COL} ${col} · ${D.TEXT.ROW} ${row}` });
        if (!devOverlay.shown) return;

        const cam = g.cameras.main, view = cam.worldView, zoom = cam.zoom;
        const sx = (wx: number) => Math.round((wx - view.x) * zoom), sy = (wy: number) => Math.round((wy - view.y) * zoom);
        const W = GAME.WIDTH, H = GAME.HEIGHT, R = D.RULER;
        const first = tileAt(view.x, TILE), last = tileAt(view.right, TILE);
        // The tile grid, faint.
        this.gfx.lineStyle(1, D.GRID.COLOR, D.GRID.ALPHA);
        for (let x = first; x <= last + 1; x++) this.gfx.lineBetween(sx(x * TILE) + 0.5, 0, sx(x * TILE) + 0.5, H);
        for (let y = tileAt(view.y, TILE); y <= tileAt(view.bottom, TILE) + 1; y++) this.gfx.lineBetween(0, sy(y * TILE) + 0.5, W, sy(y * TILE) + 0.5);
        // The ruler: a tick per column, a longer one and its number every NUMBER_EVERY.
        const top = H - R.HEIGHT;
        this.gfx.fillStyle(R.BACK, R.BACK_ALPHA).fillRect(0, top, W, R.HEIGHT);
        this.gfx.lineStyle(1, R.TICK, R.TICK_ALPHA);
        let n = 0;
        for (let x = first; x <= last; x++) {
            const major = x % R.NUMBER_EVERY === 0;
            this.gfx.lineBetween(sx(x * TILE) + 0.5, H, sx(x * TILE) + 0.5, H - (major ? R.MAJOR_PX : R.TICK_PX));
            if (major && n < this.numbers.length) this.numbers[n++].setText(String(x)).setPosition(sx(x * TILE + TILE / 2), H - 1).setVisible(true);
        }
        // Section borders: dashed lines at the checkpoints, the letter of the section that starts there.
        let m = 0;
        this.gfx.lineStyle(1, D.BORDER.COLOR, D.BORDER.ALPHA);
        starts.forEach(s => {
            const x = sx(s * TILE) + 0.5;
            if (x < 0 || x > W) return;
            for (let y = 0; y < top; y += D.BORDER.DASH_PX + D.BORDER.GAP_PX) this.gfx.lineBetween(x, y, x, Math.min(top, y + D.BORDER.DASH_PX));
            if (m < this.letters.length) this.letters[m++].setText(sectionLetter(sectionIndex(starts, s))).setPosition(Math.round(x) + D.BORDER.LETTER_DX, D.BORDER.LETTER_Y).setVisible(true);
        });
        // The sled ride's ground surface (M16 step 2): the first surface below the view's top, broken over a pit.
        if (g.slopeGrid) {
            const S = D.SURFACE, grid = g.slopeGrid;
            let points = 0, prev: { x: number; y: number } | null = null;
            this.gfx.lineStyle(1, S.COLOR, S.ALPHA);
            for (let wx = Math.floor(view.x / S.STEP_PX) * S.STEP_PX; wx <= view.right + S.STEP_PX; wx += S.STEP_PX) {
                const wy = surfaceAt(grid, wx, view.y - TILE);
                if (wy === null || wy > view.bottom + TILE) { prev = null; continue; }
                const pt = { x: sx(wx), y: sy(wy) };
                if (prev) this.gfx.lineBetween(prev.x, prev.y, pt.x, pt.y);
                prev = pt;
                points++;
            }
            devOverlay.surfacePoints = points;
        }
        // The tile under the mouse.
        const p = this.input.activePointer;
        if (this.pointerInside && p.x >= 0 && p.x < W && p.y >= 0 && p.y < H) {
            const cx = tileAt(view.x + p.x / zoom, TILE), cy = tileAt(view.y + p.y / zoom, TILE);
            devOverlay.cursor = { col: cx, row: cy };
            this.gfx.lineStyle(1, D.CURSOR.COLOR, D.CURSOR.ALPHA).strokeRect(sx(cx * TILE) + 0.5, sy(cy * TILE) + 0.5, TILE * zoom - 1, TILE * zoom - 1);
            const text = `${D.TEXT.COL} ${cx} · ${D.TEXT.ROW} ${cy}`;
            this.cursorText.setText(text).setVisible(true);
            const tx = Math.min(sx((cx + 1) * TILE) + 2, W - this.cursorText.width - D.MARGIN);
            this.cursorText.setPosition(tx, Math.max(sy(cy * TILE), this.cursorText.height));
        }
        this.showLabel(top);
        this.showTime(top);
    }

    /** The river or the bear's run: the section and the distance along (no columns there). */
    private along (s: River | Chase, key: 'River' | 'Chase'): void
    {
        const z = Math.round(key === 'River' ? (s as River).boat.z : (s as Chase).cat.z);
        const section = sectionIndex(s.sectionStarts, z);
        Object.assign(devOverlay, { section: sectionLetter(section), along: z,
            label: `${sectionLabel(s.level, section)} · ${D.TEXT.ALONG} ${z} / ${Math.round(s.route.length)}` });
        if (devOverlay.shown) { this.showLabel(GAME.HEIGHT); this.showTime(GAME.HEIGHT); }
    }

    /** The level's time on a dark plate: in the bottom-right corner, its bottom at `bottom`, or in the top-left corner. */
    private showTime (bottom: number, corner: 'bottomRight' | 'topLeft' = 'bottomRight'): void
    {
        const L = D.LABEL, t = this.timeText.setText(devOverlay.time ?? '').setVisible(true);
        const w = t.width + 2 * L.PAD_X, h = t.height + 2 * L.PAD_Y;
        const left = corner === 'topLeft' ? D.MARGIN : GAME.WIDTH - D.MARGIN - w, top = corner === 'topLeft' ? D.MARGIN : bottom - h;
        t.setPosition(left + w - L.PAD_X, top + h - L.PAD_Y);
        this.gfx.fillStyle(L.BACK, L.BACK_ALPHA).fillRect(left, top, w, h);
    }

    /** The label in the bottom-left corner, on a dark plate, its bottom at `bottom`. */
    private showLabel (bottom: number): void
    {
        const L = D.LABEL, x = D.MARGIN + L.PAD_X, y = bottom - L.PAD_Y;
        this.label.setText(devOverlay.label ?? '').setPosition(x, y).setVisible(true);
        this.gfx.fillStyle(L.BACK, L.BACK_ALPHA).fillRect(D.MARGIN, y - this.label.height - L.PAD_Y, this.label.width + 2 * L.PAD_X, this.label.height + 2 * L.PAD_Y);
    }
}
