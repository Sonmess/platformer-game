import Phaser from 'phaser';
import { ANIM, ASSETS, GAME, HUD, SETTINGS, TAP, TITLE } from '../config/constants';
import type { ControlRow } from '../config/texts';
import { EV, events } from '../core/events';
import type { MenuKeys, SettingsMenu, SettingsRow } from '../core/menu';
import { browserStore } from '../core/progress';
import { playerSettings, saveSettings, stepDifficulty, stepTouchLook, stepTouchMode } from '../core/settings';
import { analytics } from './Analytics';
import { music } from './Music';
import { buzz } from './haptics';
import { onTap } from './tap';

/**
 * The screens the title and the pause share (2026-12-12): a dark panel with a heading and "back", the Controls rows with
 * little cats acting them out, and the Settings rows (volume bars, the touch controls; on the title also the language and
 * clearing the progress). Drawn here once; each scene keeps its own menu logic (`TitleMenu` / `PauseMenu`) and passes
 * taps back to it as the keys they stand for.
 */

/** The menus' text style: the HUD font, white with a dark outline, centred lines. */
export function menuStyle (fontSize: string, strokeThickness: number = HUD.TEXT_STROKE_WIDTH): Phaser.Types.GameObjects.Text.TextStyle
{
    return {
        fontFamily: HUD.FONT_FAMILY, fontSize, color: HUD.TEXT_COLOR, align: 'center',
        stroke: HUD.TEXT_STROKE, strokeThickness, testString: HUD.TEXT_METRICS
    };
}

/** Where a screen's panel sits (game px): its top and bottom, width (centred), heading, and "back" in its top right. */
export interface ScreenLayout
{
    TOP: number;
    BOTTOM: number;
    WIDTH: number;
    HEADING_Y: number;
    BACK_INSET: number;
    BACK_Y: number;
}

/** A screen over the background: a dark panel, its name, and how to go back (a tap on that = back). Hidden at first. */
export function createScreen (scene: Phaser.Scene, heading: string, touch: boolean, onBack: () => void, layout: ScreenLayout = TITLE.SCREEN): Phaser.GameObjects.Container
{
    const S = layout, cx = GAME.WIDTH / 2;
    const panel = scene.add.rectangle(cx, (S.TOP + S.BOTTOM) / 2, S.WIDTH, S.BOTTOM - S.TOP, TITLE.PANEL.COLOR, TITLE.PANEL.ALPHA);
    const title = scene.add.text(cx, S.HEADING_Y, heading, menuStyle(TITLE.ITEM_SIZE)).setOrigin(0.5, 0).setColor(TITLE.MENU.CHOSEN_COLOR);
    const back = scene.add.text(cx + S.WIDTH / 2 - S.BACK_INSET, S.BACK_Y, touch ? TITLE.TEXT.BACK_TOUCH : TITLE.TEXT.BACK, menuStyle(TITLE.LINE_SIZE)).setOrigin(1, 0);
    onTap(scene, back, `back-${heading}`, onBack);
    return scene.add.container(0, 0, [panel, title, back]).setVisible(false);
}

/** The text lines of a screen, top to bottom (left to right within a line); for the test API. */
export function screenLines (screen: Phaser.GameObjects.Container): string[]
{
    return screen.list
        .filter((o): o is Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Text)
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map(t => t.text);
}

/** A volume set (by a step or a tap on its bar): saved, heard at once (for the sounds, the click is the sample). */
export function setVolume (which: 'music' | 'sfx', value: number): void
{
    if (playerSettings[which] === value) return;
    playerSettings[which] = value;
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    if (which === 'music') music.refresh();
    events.emit(EV.MENU_MOVE, {});
}

/** The touch controls' next mode (`dir`), saved. The scene draws itself again after it (buttons and hints follow it). */
export function stepTouch (dir: 1 | -1): void
{
    playerSettings.touch = stepTouchMode(playerSettings.touch, dir);
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    events.emit(EV.MENU_MOVE, {});
}

/**
 * The next difficulty (`dir`), saved. Nothing to draw again: the panel shows it on its next render, and the lives follow
 * from the next new game or retry after the game was over (`state.enter()`).
 */
export function stepDifficultySetting (dir: 1 | -1): void
{
    playerSettings.difficulty = stepDifficulty(playerSettings.difficulty, dir);
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    events.emit(EV.MENU_MOVE, {});
}

type Icon = NonNullable<ControlRow['icon']>;

/** The Controls rows on a screen: groups of keys, each move and ability with a little cat acting it out. */
export class ControlsPanel
{
    private readonly icons: Partial<Record<Icon, Phaser.GameObjects.Sprite>> = {};

    constructor (scene: Phaser.Scene, screen: Phaser.GameObjects.Container, rows: readonly ControlRow[])
    {
        const C = TITLE.CONTROLS, chosen = TITLE.MENU.CHOSEN_COLOR;
        for (const row of rows) {
            let x = row.icon ? C.TEXT_X : C.LABEL_X;
            if (row.label) {
                const label = scene.add.text(C.LABEL_X, row.y, row.label, menuStyle(TITLE.LINE_SIZE)).setColor(chosen);
                screen.add(label);
                x = C.LABEL_X + label.width + C.LABEL_GAP;
            }
            if (row.text) screen.add(scene.add.text(x, row.y, row.text, menuStyle(TITLE.LINE_SIZE)));
            if (row.icon) {
                const cat = scene.add.sprite(C.ICON_X, row.y + 16, ASSETS.CAT.idle.key, 0).setOrigin(0.5, 1);
                if (row.icon === 'run') cat.play(ANIM.CAT_RUN);
                if (row.icon === 'climb') cat.play(ANIM.CAT_CLIMB);
                cat.setData('baseY', cat.y);
                this.icons[row.icon] = cat;
                screen.add(cat);
            }
        }
    }

    /** The cats at `ms`: one hops, one meows, one swipes (the runner and climber just play). */
    actOut (ms: number): void
    {
        const { HOP, POSE, CLAW_DELAY_MS } = TITLE.CONTROLS, A = ASSETS.CAT;
        const jump = this.icons.jump;
        if (jump) {
            const t = ms % HOP.CYCLE_MS, base = jump.getData('baseY') as number;
            if (t < HOP.AIR_MS) {
                const k = t / HOP.AIR_MS;
                jump.setTexture(A.jump.key, k < 0.5 ? 0 : 1).setY(Math.round(base - Math.sin(k * Math.PI) * HOP.HEIGHT_PX));
            } else {
                jump.setTexture(A.idle.key, 0).setY(base);
            }
        }
        const pose = (cat: Phaser.GameObjects.Sprite | undefined, key: string, at: number) =>
            cat?.setTexture((at % POSE.CYCLE_MS) < POSE.SHOW_MS ? key : A.idle.key, 0);
        pose(this.icons.meow, A.meow.key, ms);
        pose(this.icons.claw, A.claw.key, ms + POSE.CYCLE_MS - CLAW_DELAY_MS);
    }
}

/** What a Settings panel needs from its scene: whether its taps count now, and the menu fed the keys a tap stands for. */
export interface SettingsHost
{
    /** The Settings screen is open and taking input. */
    open (): boolean;
    tap (keys: Partial<MenuKeys>): void;
}

/** Where a Settings panel's rows sit (game px): a list from FIRST_Y, STEP apart, SHOWN rows at a time (more scroll, the
 *  arrows at ARROW_X: M19), and its hint line; NOTE_Y: a line shown while the difficulty is chosen, saying when it counts
 *  (the pause's). */
export interface SettingsLayout
{
    FIRST_Y: number;
    STEP: number;
    SHOWN: number;
    ARROW_X: number;
    HINT_Y: number;
    NOTE_Y?: number;
}

/** What a Settings row moves when the list scrolls: its label, value, volume bar and tap zones. */
type RowPart = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible;

/** The statistics switched on or off (M17), saved; switching them off drops what waits to be sent. */
export function toggleStats (): void
{
    playerSettings.stats = !playerSettings.stats;
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    analytics.refresh();
    events.emit(EV.MENU_MOVE, {});
}

/** The touch buttons' look stepped on (M19), saved; the Touch scene draws them anew at once (the pause's button shows it). */
export function stepTouchLookSetting (dir: 1 | -1): void
{
    playerSettings.touchLook = stepTouchLook(playerSettings.touchLook, dir);
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    events.emit(EV.MENU_MOVE, {});
}

/** The touch buttons' buzz switched on or off (M19), saved; switched on, it buzzes once (as a sample). */
export function toggleVibrate (): void
{
    playerSettings.vibrate = !playerSettings.vibrate;
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    buzz();
    events.emit(EV.MENU_MOVE, {});
}

/** The cross fixed or floating (M19 step 5b), saved; the Touch scene uses it at once. */
export function toggleDpad (): void
{
    playerSettings.dpad = playerSettings.dpad === 'fixed' ? 'float' : 'fixed';
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    events.emit(EV.MENU_MOVE, {});
}

/**
 * The Settings rows of `menu` (its `rows`): Music and Sounds (a bar of steps and a percentage), Touch controls,
 * Language and Difficulty (between arrows), Clear progress (asks first), Back. Taps: a row is chosen (Touch, Language,
 * Difficulty, Clear and Back act at once); a bar sets the volume where it is tapped (its left edge = 0).
 */
export class SettingsPanel
{
    /** Until when (render's `ms`) "the progress is cleared" shows. */
    statusUntil = 0;
    private ms = 0;
    private readonly rows: Partial<Record<SettingsRow, Phaser.GameObjects.Text>> = {};
    private readonly cells: Partial<Record<'music' | 'sfx', Phaser.GameObjects.Rectangle[]>> = {};
    private readonly percent: Partial<Record<'music' | 'sfx', Phaser.GameObjects.Text>> = {};
    private readonly ask: Phaser.GameObjects.Text[] = [];
    private yes?: Phaser.GameObjects.Text;
    private no?: Phaser.GameObjects.Text;
    private status?: Phaser.GameObjects.Text;
    private difficulty?: Phaser.GameObjects.Text;
    private stats?: Phaser.GameObjects.Text;
    private vibrate?: Phaser.GameObjects.Text;
    private dpad?: Phaser.GameObjects.Text;
    private look?: Phaser.GameObjects.Text;
    private note?: Phaser.GameObjects.Text;
    private readonly pointer: Phaser.GameObjects.Image;
    /** Everything that scrolls with its row (M19). */
    private readonly parts: [SettingsRow, RowPart][] = [];
    private readonly up: Phaser.GameObjects.Triangle;
    private readonly down: Phaser.GameObjects.Triangle;
    /** A finger (or the mouse) dragging the list: where it went down and the list's top then. */
    private drag: { y: number; top: number } | null = null;
    /** The finger down now has scrolled the list: lifting it is not a tap on a row. */
    private dragged = false;

    constructor (scene: Phaser.Scene, screen: Phaser.GameObjects.Container, private readonly menu: SettingsMenu,
        private readonly host: SettingsHost, private readonly layout: SettingsLayout, touch: boolean)
    {
        const S = TITLE.SETTINGS, T = TITLE.TEXT, cx = GAME.WIDTH / 2, has = (r: SettingsRow) => menu.rows.includes(r);
        menu.shown = layout.SHOWN;
        // Placed for now; render() puts every row where the scrolled list has it (and hides the ones out of view).
        const y = (r: SettingsRow) => layout.FIRST_Y + menu.rows.indexOf(r) * layout.STEP;
        const line = (x: number, ly: number, text: string, originX = 0) => {
            const t = scene.add.text(x, ly, text, menuStyle(TITLE.LINE_SIZE)).setOrigin(originX, 0.5);
            screen.add(t);
            return t;
        };
        const part = <O extends RowPart>(r: SettingsRow, o: O): O => { this.parts.push([r, o]); return o; };
        const labels: Record<SettingsRow, string> = {
            music: T.MUSIC_ROW, sfx: T.SFX_ROW, touch: T.TOUCH_ROW, dpad: T.DPAD_ROW, look: T.LOOK_ROW, vibrate: T.VIBRATE_ROW, language: T.LANGUAGE_ROW, difficulty: T.DIFFICULTY_ROW, stats: T.STATS_ROW, clear: T.CLEAR_ROW, back: T.BACK_ROW
        };
        for (const r of menu.rows) this.rows[r] = part(r, line(S.LABEL_X, y(r), labels[r]));
        const C = S.CELL;
        const bar = (r: 'music' | 'sfx') => Array.from({ length: SETTINGS.STEPS }, (_, i) => {
            const cell = scene.add.rectangle(S.BAR_X + i * (C.W + C.GAP), y(r), C.W, C.H, C.OFF).setOrigin(0, 0.5).setStrokeStyle(1, C.EDGE);
            screen.add(cell);
            return part(r, cell);
        });
        for (const which of ['music', 'sfx'] as const) if (has(which)) this.cells[which] = bar(which);
        menu.rows.forEach((r, i) => onTap(scene, this.rows[r]!, `settings-${r}`, () => {
            if (!this.taking()) return;
            if (menu.row !== i) { menu.row = i; events.emit(EV.MENU_MOVE, {}); this.render(this.ms); }
            if (r !== 'music' && r !== 'sfx') host.tap({ confirmPressed: true });
        }));
        for (const which of ['music', 'sfx'] as const) {
            if (!has(which)) continue;
            const w = SETTINGS.STEPS * (C.W + C.GAP);
            const z = part(which, scene.add.zone(S.BAR_X + w / 2, y(which), w + C.W, C.H + 2 * C.GAP + 8));
            screen.add(z);
            onTap(scene, z, `bar-${which}`, pointer => {
                if (!this.taking()) return;
                menu.select(which);
                setVolume(which, Math.min(SETTINGS.STEPS, Math.max(0, Math.ceil((pointer.x - S.BAR_X) / (C.W + C.GAP)))));
                this.render(this.ms);
            }, 0);
            this.percent[which] = part(which, line(S.PERCENT_X, y(which), ''));
        }
        // A tap on a value between arrows steps it on, as Enter does.
        const value = (row: SettingsRow, text: string, name: string) => {
            const t = part(row, line(S.VALUE_X, y(row), text));
            onTap(scene, t, name, () => {
                if (!this.taking()) return;
                menu.select(row);
                host.tap({ confirmPressed: true });
            });
            return t;
        };
        if (has('touch')) value('touch', T.touchMode(playerSettings.touch), 'touch-mode');
        if (has('language')) value('language', `<  ${TITLE.LANGUAGE.NAMES[playerSettings.language]}  >`, 'language-value');
        if (has('difficulty')) this.difficulty = value('difficulty', this.difficultyText(), 'difficulty-value');
        if (has('stats')) this.stats = value('stats', this.statsText(), 'stats-value');
        if (has('vibrate')) this.vibrate = value('vibrate', this.vibrateText(), 'vibrate-value');
        if (has('dpad')) this.dpad = value('dpad', this.dpadText(), 'dpad-value');
        if (has('look')) this.look = value('look', this.lookText(), 'look-value');
        if (has('difficulty') && layout.NOTE_Y !== undefined) this.note = line(cx, layout.NOTE_Y, T.DIFFICULTY_NOTE, 0.5);
        if (has('clear')) {
            this.ask.push(line(cx, S.ASK_Y, T.ASK, 0.5), line(cx, S.ASK_DETAIL_Y, T.ASK_DETAIL, 0.5));
            this.yes = line(cx - S.ANSWER_DX, S.ANSWERS_Y, T.YES, 0.5);
            this.no = line(cx + S.ANSWER_DX, S.ANSWERS_Y, T.NO, 0.5);
            const answer = (isYes: boolean) => () => {
                if (!menu.asking) return;
                menu.yes = isYes;
                host.tap({ confirmPressed: true });
            };
            onTap(scene, this.yes, 'yes', answer(true), 10);
            onTap(scene, this.no, 'no', answer(false), 10);
            this.status = line(cx, S.STATUS_Y, T.CLEARED, 0.5);
        }
        line(cx, layout.HINT_Y, touch ? T.SETTINGS_HINT_TOUCH : T.SETTINGS_HINT, 0.5);
        this.pointer = scene.add.image(0, 0, ASSETS.CAT.head.key).setOrigin(1, 0.5);
        screen.add(this.pointer);

        // More rows than fit (M19: a phone): scroll arrows (as the Badges screen's; a tap scrolls a row), a swipe or a
        // mouse drag over the list, the mouse wheel.
        const A = TITLE.ABOUT.ARROW;
        this.up = scene.add.triangle(layout.ARROW_X, layout.FIRST_Y, 0, A.SIZE, A.SIZE, 0, 2 * A.SIZE, A.SIZE, A.COLOR);
        this.down = scene.add.triangle(layout.ARROW_X, layout.FIRST_Y + (menu.shown - 1) * layout.STEP, 0, 0, 2 * A.SIZE, 0, A.SIZE, A.SIZE, A.COLOR);
        screen.add([this.up, this.down]);
        const scroll = (rows: number) => {
            if (!this.taking() || !menu.scrollBy(rows)) return;
            events.emit(EV.MENU_MOVE, {});
            this.render(this.ms);
        };
        onTap(scene, this.up, 'settings-up', () => scroll(-1), A.TAP_PAD);
        onTap(scene, this.down, 'settings-down', () => scroll(1), A.TAP_PAD);
        const inList = (p: Phaser.Input.Pointer) =>
            p.y >= layout.FIRST_Y - layout.STEP / 2 && p.y <= layout.FIRST_Y + (menu.shown - 0.5) * layout.STEP;
        const input = scene.input;
        const onDown = (p: Phaser.Input.Pointer) => {
            this.dragged = false;
            this.drag = this.taking() && inList(p) && menu.maxTop > 0 ? { y: p.y, top: menu.top } : null;
        };
        const onMove = (p: Phaser.Input.Pointer) => {
            if (!this.drag || !p.isDown || !host.open() || menu.asking) return;
            if (menu.scrollBy(this.drag.top + Math.round((this.drag.y - p.y) / layout.STEP) - menu.top)) {
                this.dragged = true;
                this.render(this.ms);
            }
        };
        const onUp = () => { this.drag = null; };
        const onWheel = (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
            if (dy !== 0 && inList(p)) scroll(Math.sign(dy));
        };
        input.on(Phaser.Input.Events.POINTER_DOWN, onDown);
        input.on(Phaser.Input.Events.POINTER_MOVE, onMove);
        input.on(Phaser.Input.Events.POINTER_UP, onUp);
        input.on(Phaser.Input.Events.POINTER_WHEEL, onWheel);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            input.off(Phaser.Input.Events.POINTER_DOWN, onDown);
            input.off(Phaser.Input.Events.POINTER_MOVE, onMove);
            input.off(Phaser.Input.Events.POINTER_UP, onUp);
            input.off(Phaser.Input.Events.POINTER_WHEEL, onWheel);
        });
    }

    /** The difficulty in force between arrows. */
    private difficultyText (): string
    {
        return `<  ${TITLE.TEXT.DIFFICULTIES[playerSettings.difficulty]}  >`;
    }

    /** Sending the statistics or not, between arrows. */
    private statsText (): string
    {
        return `<  ${TITLE.TEXT.STATS[playerSettings.stats ? 'on' : 'off']}  >`;
    }

    /** The cross fixed or floating, between arrows (M19 step 5b). */
    private dpadText (): string
    {
        return `<  ${TITLE.TEXT.DPAD[playerSettings.dpad]}  >`;
    }

    /** The buzz on or off, between arrows (M19). */
    private vibrateText (): string
    {
        return `<  ${TITLE.TEXT.VIBRATE[playerSettings.vibrate ? 'on' : 'off']}  >`;
    }

    /** The buttons' look, between arrows (M19). */
    private lookText (): string
    {
        return `<  ${TITLE.TEXT.LOOKS[playerSettings.touchLook]}  >`;
    }

    /** Taps on rows and bars count: the screen is open, no question is asked, and the finger did not scroll the list. */
    private taking (): boolean
    {
        return this.host.open() && !this.menu.asking && !this.dragged;
    }

    /** The panel as it stands at `ms` (the scene's shown time): the chosen row (or answer) with the pointer, the volumes. */
    render (ms: number): void
    {
        this.ms = ms;
        const M = TITLE.MENU, S = TITLE.SETTINGS, st = this.menu, L = this.layout;
        st.follow();
        for (const [r, o] of this.parts) {
            const slot = st.rows.indexOf(r) - st.top;
            o.setY(L.FIRST_Y + slot * L.STEP).setVisible(!st.asking && slot >= 0 && slot < st.shown);
        }
        // While "really clear the progress?" is asked, it stands in for the list.
        this.up.setVisible(!st.asking && st.top > 0);
        this.down.setVisible(!st.asking && st.top < st.maxTop);
        for (const r of st.rows) {
            const chosen = !st.asking && st.item === r;
            this.rows[r]!.setColor(chosen ? M.CHOSEN_COLOR : M.COLOR).setAlpha(chosen || st.asking && r === 'clear' ? 1 : M.DIM_ALPHA);
        }
        for (const which of ['music', 'sfx'] as const) {
            this.cells[which]?.forEach((cell, i) => cell.setFillStyle(i < playerSettings[which] ? S.CELL.ON : S.CELL.OFF));
            this.percent[which]?.setText(TITLE.TEXT.percent(playerSettings[which], SETTINGS.STEPS));
        }
        for (const t of this.ask) t.setVisible(st.asking);
        if (this.yes && this.no) {
            this.yes.setVisible(st.asking).setColor(st.yes ? M.CHOSEN_COLOR : M.COLOR).setAlpha(st.yes ? 1 : M.DIM_ALPHA);
            this.no.setVisible(st.asking).setColor(st.yes ? M.COLOR : M.CHOSEN_COLOR).setAlpha(st.yes ? M.DIM_ALPHA : 1);
        }
        this.status?.setVisible(!st.asking && ms < this.statusUntil);
        // Another name, another width: the tap area follows it (onTap sized it to the text it had then).
        const retext = (t: Phaser.GameObjects.Text | undefined, text: string) => {
            if (!t || t.text === text) return;
            t.setText(text);
            (t.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setTo(-TAP.PAD, -TAP.PAD, t.width + 2 * TAP.PAD, t.height + 2 * TAP.PAD);
        };
        retext(this.difficulty, this.difficultyText());
        retext(this.stats, this.statsText());
        retext(this.vibrate, this.vibrateText());
        retext(this.dpad, this.dpadText());
        retext(this.look, this.lookText());
        this.note?.setVisible(!st.asking && st.item === 'difficulty');
        const at = st.asking && this.yes && this.no ? (st.yes ? this.yes : this.no) : this.rows[st.item]!;
        const left = at.x - at.width * at.originX;
        this.pointer.setPosition(left - M.POINTER_GAP, at.y).setVisible(Math.floor(ms / TITLE.PROMPT_BLINK_MS) % 2 === 0);
    }
}
