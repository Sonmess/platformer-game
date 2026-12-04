import Phaser, { Scene } from 'phaser';
import { ANIM, ASSETS, AUDIO, GAME, GROUND_TILES, HUD, LEVELS, PLATFORM_LEVELS, PROGRESS, SETTINGS, TILE, TITLE, levelDef, levelScene, type PlatformLevelDef } from '../config/constants';
import { EV, events } from '../core/events';
import { MENU_ITEMS, NO_KEYS, SETTINGS_ROWS, TitleMenu, type MenuAction, type MenuKeys, type SettingsRow, type TitleScreen } from '../core/menu';
import { backdropAt } from '../core/backdrop';
import { clearProgress, LANGUAGES, playerSettings, saveSettings, stepLanguage, stepTouchMode, stepVolume, type Language } from '../core/settings';
import { setLanguage } from '../systems/language';
import { tileVariant } from '../core/tiles';
import { browserStore, loadUnlocked, stepLevel } from '../core/progress';
import { SoundEffects } from '../systems/Audio';
import { Input } from '../systems/Input';
import { music } from '../systems/Music';
import { Parallax } from '../systems/Parallax';
import { onTap, touchControls } from '../systems/tap';
import { goFullscreen } from '../systems/orientation';

/**
 * Title screen: the platform levels' backgrounds drift by in turn, fading from one into the next (`backdropAt()` in
 * src/core/backdrop.ts), while the cat runs in place on a strip of that level's ground. Under the name a small menu
 * (M8, `TitleMenu` in src/core/menu.ts): Play / Continue (← → choose the level), Controls and Settings, each of the
 * last two a screen of its own over the same background. Starting fades into the level. Everything can be tapped too
 * (M9): an item is chosen and confirmed at once, the level line's halves step the level, a volume bar is set where it
 * is tapped; on a touch screen the hints speak of tapping.
 */
export class Title extends Scene
{
    private controls: Input;
    /** One background and ground strip per platform level, in level order; exposed (level numbers) to the test API. */
    private backdrops: { level: number; parallax: Parallax; ground: Phaser.Tilemaps.TilemapLayer }[] = [];
    backdrop = { level: 1, next: 1, t: 0 };
    /** World column of the strip's first tile (the variants scroll along with the ground). */
    private groundCol = -1;
    readonly menu = new TitleMenu();
    private items: { play: Phaser.GameObjects.Text; controls: Phaser.GameObjects.Text; settings: Phaser.GameObjects.Text };
    private levelText: Phaser.GameObjects.Text;
    private pointer: Phaser.GameObjects.Image;
    private hint: Phaser.GameObjects.Text;
    private nameText: Phaser.GameObjects.Text;
    private runner: Phaser.GameObjects.Sprite;
    /** A touch screen: hints for tapping (the taps themselves work everywhere, a mouse click too). */
    private touch = false;
    /** Tap zones over the main menu's items and the level line's halves (shown only with the menu). */
    private menuZones: Phaser.GameObjects.Zone[] = [];
    /** The "SK | EN" shortcut in the main menu's corner (M10). */
    private languageShortcut: Phaser.GameObjects.Text[] = [];
    /** The Settings screen's parts (built once, redrawn by renderSettings()). */
    private set!: {
        rows: Record<SettingsRow, Phaser.GameObjects.Text>;
        cells: Record<'music' | 'sfx', Phaser.GameObjects.Rectangle[]>;
        percent: Record<'music' | 'sfx', Phaser.GameObjects.Text>;
        touchMode: Phaser.GameObjects.Text;
        language: Phaser.GameObjects.Text;
        ask: Phaser.GameObjects.Text[];
        yes: Phaser.GameObjects.Text;
        no: Phaser.GameObjects.Text;
        status: Phaser.GameObjects.Text;
        pointer: Phaser.GameObjects.Image;
    };
    /** Until when (shownMs) "the progress is cleared" shows. */
    private clearedUntil = 0;
    /** The little cats on the Controls screen, by what they act out. */
    private icons: Partial<Record<'run' | 'jump' | 'climb' | 'meow' | 'claw', Phaser.GameObjects.Sprite>> = {};
    private screens: Record<Exclude<TitleScreen, 'menu'>, Phaser.GameObjects.Container>;
    /** Highest unlocked level (saved progress) and the one Enter starts; exposed to the test API. */
    unlocked = 1;
    selected = 1;
    private shownMs = 0;
    private starting = false;
    /** Virtual camera scroll the background is drawn at (px). */
    scrollX = 0;

    constructor ()
    {
        super('Title');
    }

    /** `settingsRow`: open straight on the Settings screen at that row (after the touch controls or the language were switched). */
    init (data?: { settingsRow?: number })
    {
        this.shownMs = 0;
        this.clearedUntil = 0;
        this.scrollX = 0;
        this.groundCol = -1;
        this.starting = false;
        this.menu.screen = 'menu';
        this.menu.selected = 0;
        if (data?.settingsRow !== undefined) {
            this.menu.selected = MENU_ITEMS.indexOf('settings');
            this.menu.screen = 'settings';
            this.menu.settings.reset();
            this.menu.settings.row = data.settingsRow;
        }
        // Used once: Phaser keeps a scene's data for a later `scene.start('Title')` that passes none (pause Q, results
        // Esc …), which would open Settings again instead of the menu.
        this.sys.settings.data = {};
        this.unlocked = loadUnlocked(browserStore(), PROGRESS.STORAGE_KEY, LEVELS.length);
        this.selected = this.unlocked;      // continue where the player got to
    }

    create ()
    {
        this.backdrops = PLATFORM_LEVELS.map(def => {
            const parallax = new Parallax(this, def.parallax, def.skyColor, def.sun, { ownSky: true });
            if (def.sun) parallax.applyProgress(TITLE.BACKDROP.DAWN_PROGRESS);     // the dawn, the sun up beside the name
            return { level: LEVELS.indexOf(def) + 1, parallax, ground: this.createGround(def) };
        });
        this.showBackdrop();

        this.runner = this.add.sprite(TITLE.CAT_X, TITLE.GROUND_ROW * TILE, ASSETS.CAT.run.key)
            .setOrigin(0.5, 1).play(ANIM.CAT_RUN);

        const cx = GAME.WIDTH / 2, M = TITLE.MENU;
        this.touch = touchControls();
        this.nameText = this.add.text(cx, TITLE.NAME_Y, TITLE.TEXT.NAME, this.style(TITLE.NAME_SIZE, 2 * HUD.TEXT_STROKE_WIDTH)).setOrigin(0.5);
        this.items = {
            play: this.add.text(cx, M.PLAY_Y, '', this.style(TITLE.ITEM_SIZE)).setOrigin(0.5),
            controls: this.add.text(cx, M.CONTROLS_Y, TITLE.TEXT.CONTROLS_ITEM, this.style(TITLE.ITEM_SIZE)).setOrigin(0.5),
            settings: this.add.text(cx, M.SETTINGS_Y, TITLE.TEXT.SETTINGS_ITEM, this.style(TITLE.ITEM_SIZE)).setOrigin(0.5)
        };
        this.levelText = this.add.text(cx, M.LEVEL_Y, '', this.style(TITLE.LINE_SIZE)).setOrigin(0.5);
        this.pointer = this.add.image(0, 0, ASSETS.CAT.head.key).setOrigin(1, 0.5);
        this.hint = this.add.text(cx, M.HINT_Y, this.touch ? TITLE.TEXT.HINT_TOUCH : TITLE.TEXT.HINT, this.style(TITLE.LINE_SIZE)).setOrigin(0.5);
        // Taps: an item is chosen and confirmed at once; the level line's left half steps back, its right half on.
        const zone = (x: number, y: number, w: number, name: string, fn: () => void) => {
            const z = this.add.zone(x, y, w, M.TAP_H);
            onTap(this, z, name, fn, 0);
            this.menuZones.push(z);
        };
        MENU_ITEMS.forEach((item, i) => zone(cx, this.items[item].y, M.TAP_W, item, () => {
            if (this.menu.screen !== 'menu') return;
            this.menu.selected = i;
            this.tap({ confirmPressed: true });
        }));
        zone(cx - M.TAP_W / 4, M.LEVEL_Y, M.TAP_W / 2, 'level-left', () => { this.menu.selected = 0; this.tap({ leftPressed: true }); });
        zone(cx + M.TAP_W / 4, M.LEVEL_Y, M.TAP_W / 2, 'level-right', () => { this.menu.selected = 0; this.tap({ rightPressed: true }); });
        this.languageShortcut = this.createLanguageShortcut();
        this.screens = {
            controls: this.createControlsScreen(),
            settings: this.createSettingsScreen()
        };
        this.showMenu();

        this.controls = new Input(this);
        this.controls.reset();      // a key still held from the previous screen is not a new press here
        new SoundEffects(this);     // the menu's clicks (it only hears menu events here)
        // On a phone, the first tap anywhere asks for full screen and sideways (only a tap may ask for it).
        this.input.on(Phaser.Input.Events.POINTER_UP, () => goFullscreen(this.scale));
        music.start(this, AUDIO.TITLE_MUSIC);
        this.cameras.main.fadeIn(TITLE.FADE_MS);
    }

    /** The pointer at the chosen item is showing (it blinks); exposed to the test API. */
    get promptVisible (): boolean
    {
        return this.pointer?.visible ?? false;
    }

    update (_time: number, delta: number)
    {
        // Count from deltas: the scene clock's `now` is stale inside create() of a freshly started scene.
        this.shownMs += delta;
        this.scrollX += TITLE.DRIFT_SPEED * delta / 1000;
        for (const b of this.backdrops) {
            b.parallax.scrollTo(this.scrollX);
            b.ground.x = -(Math.round(this.scrollX) % TILE);
        }
        this.paintGround(Math.floor(Math.round(this.scrollX) / TILE));
        this.showBackdrop();
        this.pointer.setVisible(this.menu.screen === 'menu' && Math.floor(this.shownMs / TITLE.PROMPT_BLINK_MS) % 2 === 0);
        if (this.menu.screen === 'controls') this.actOut(this.shownMs);
        if (this.menu.screen === 'settings') this.renderSettings();

        const input = this.controls.read();
        music.handleKeys(input);
        if (!this.ready()) return;
        this.apply(this.menu.handle(input));
    }

    /** Keys and taps count only after a moment (a key still held from before) and not once the level is starting. */
    private ready (): boolean
    {
        return !this.starting && this.shownMs >= TITLE.INPUT_DELAY_MS;
    }

    /** A tap: the menu gets it as the keys it stands for (e.g. a tapped item = chosen and confirmed). */
    private tap (keys: Partial<MenuKeys>): void
    {
        if (!this.ready()) return;
        this.apply(this.menu.handle({ ...NO_KEYS, ...keys }));
    }

    /** What the menu did (from keys or taps): sounds, the level choice, the settings, starting the game. */
    private apply (actions: MenuAction[]): void
    {
        if (actions.length === 0) return;
        for (const action of actions) switch (action.kind) {
            case 'move':
                events.emit(EV.MENU_MOVE, {});
                break;
            case 'level': {
                const before = this.selected;
                this.selected = stepLevel(this.selected, action.dir, this.unlocked);
                if (this.selected !== before) events.emit(EV.MENU_MOVE, {});
                break;
            }
            case 'start': {
                this.starting = true;
                events.emit(EV.MENU_SELECT, {});
                const camera = this.cameras.main;
                camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(levelScene(this.selected), { level: this.selected, entry: 'new' }));
                camera.fadeOut(TITLE.FADE_MS);
                break;
            }
            case 'open':
            case 'close':
            case 'ask':
                events.emit(EV.MENU_SELECT, {});
                break;
            case 'cancel':
                events.emit(EV.MENU_MOVE, {});
                break;
            case 'volume':
                this.setVolume(action.which, stepVolume(playerSettings[action.which], action.dir, SETTINGS.STEPS));
                break;
            case 'touch':
                // Hints, buttons and the Controls screen all follow the setting: draw the title again, back on this row.
                playerSettings.touch = stepTouchMode(playerSettings.touch, action.dir);
                saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
                events.emit(EV.MENU_MOVE, {});
                this.scene.restart({ settingsRow: SETTINGS_ROWS.indexOf('touch') });
                return;
            case 'language':
                // Every text on the title changes: draw it again, back on this row.
                this.switchLanguage(stepLanguage(playerSettings.language, action.dir), { settingsRow: SETTINGS_ROWS.indexOf('language') });
                return;
            case 'clear':
                clearProgress(browserStore(), [PROGRESS.STORAGE_KEY, PROGRESS.TREASURES_KEY]);
                this.unlocked = 1;
                this.selected = 1;
                this.clearedUntil = this.shownMs + TITLE.SETTINGS.STATUS_MS;
                events.emit(EV.MENU_SELECT, {});
                break;
        }
        this.showMenu();
    }

    /** The game in another language: saved, the page follows, the title is drawn again (on `reopen`'s screen and row). */
    private switchLanguage (language: Language, reopen: { settingsRow?: number } = {}): void
    {
        if (language === playerSettings.language) return;
        setLanguage(language);
        events.emit(EV.MENU_SELECT, {});
        this.scene.restart(reopen);
    }

    /** "SK | EN" in the main menu's top right corner: the language in force highlighted, a tap on the other switches. */
    private createLanguageShortcut (): Phaser.GameObjects.Text[]
    {
        const L = TITLE.LANGUAGE, M = TITLE.MENU;
        const parts: Phaser.GameObjects.Text[] = [];
        let x = L.RIGHT_X;
        // Laid out right to left: the last language at the edge, a separator between each two.
        [...LANGUAGES].reverse().forEach((language, i) => {
            if (i > 0) {
                const sep = this.add.text(x, L.Y, L.SEPARATOR, this.style(TITLE.LINE_SIZE)).setOrigin(1, 0.5).setAlpha(M.DIM_ALPHA);
                parts.push(sep);
                x -= sep.width + L.GAP;
            }
            const on = language === playerSettings.language;
            const code = this.add.text(x, L.Y, L.CODES[language], this.style(TITLE.LINE_SIZE)).setOrigin(1, 0.5)
                .setColor(on ? M.CHOSEN_COLOR : M.COLOR).setAlpha(on ? 1 : M.DIM_ALPHA);
            onTap(this, code, `language-${language}`, () => {
                if (this.menu.screen === 'menu' && this.ready()) this.switchLanguage(language);
            }, L.TAP_PAD);
            parts.push(code);
            x -= code.width + L.GAP;
        });
        return parts;
    }

    /** A volume set (by a step or a tap on its bar): saved, heard at once (for the sounds, the click is the sample). */
    private setVolume (which: 'music' | 'sfx', value: number): void
    {
        if (playerSettings[which] === value) return;
        playerSettings[which] = value;
        saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
        if (which === 'music') music.refresh();
        events.emit(EV.MENU_MOVE, {});
    }

    private style (fontSize: string, strokeThickness: number = HUD.TEXT_STROKE_WIDTH): Phaser.Types.GameObjects.Text.TextStyle
    {
        return {
            fontFamily: HUD.FONT_FAMILY, fontSize, color: HUD.TEXT_COLOR, align: 'center',
            stroke: HUD.TEXT_STROKE, strokeThickness, testString: HUD.TEXT_METRICS
        };
    }

    /** The menu (or the open screen): the chosen item highlighted with the pointer, the level line under Play. */
    private showMenu (): void
    {
        const M = TITLE.MENU, inMenu = this.menu.screen === 'menu';
        const n = this.selected, onPlay = this.menu.item === 'play';
        this.items.play.setText(this.unlocked > 1 && n === this.unlocked ? TITLE.TEXT.CONTINUE : TITLE.TEXT.PLAY);
        this.levelText.setText(TITLE.TEXT.level(n, levelDef(n).name, onPlay && n > 1, onPlay && n < this.unlocked));
        for (const [key, text] of Object.entries(this.items) as [keyof typeof this.items, Phaser.GameObjects.Text][]) {
            const chosen = key === this.menu.item;
            text.setVisible(inMenu).setColor(chosen ? M.CHOSEN_COLOR : M.COLOR).setAlpha(chosen ? 1 : M.DIM_ALPHA);
        }
        this.levelText.setVisible(inMenu).setAlpha(onPlay ? 1 : M.DIM_ALPHA);
        this.hint.setVisible(inMenu);
        for (const t of this.languageShortcut) t.setVisible(inMenu);
        for (const z of this.menuZones) z.setVisible(inMenu);
        this.nameText.setVisible(inMenu);
        this.runner.setVisible(inMenu);
        const at = this.items[this.menu.item];
        this.pointer.setPosition(at.x - at.width / 2 - M.POINTER_GAP, at.y);
        for (const [key, screen] of Object.entries(this.screens)) screen.setVisible(this.menu.screen === key);
        if (this.menu.screen === 'settings') this.renderSettings();
    }

    /** Settings: Music and Sounds (a bar of steps and a percentage), Touch controls and Language (between arrows), Clear
     *  progress (asks first), Back. */
    private createSettingsScreen (): Phaser.GameObjects.Container
    {
        const S = TITLE.SETTINGS, T = TITLE.TEXT, cx = GAME.WIDTH / 2;
        const screen = this.createScreen(TITLE.TEXT.SETTINGS_ITEM, []);
        const line = (x: number, y: number, text: string, originX = 0) => {
            const t = this.add.text(x, y, text, this.style(TITLE.LINE_SIZE)).setOrigin(originX, 0.5);
            screen.add(t);
            return t;
        };
        const labels: Record<SettingsRow, string> = { music: T.MUSIC_ROW, sfx: T.SFX_ROW, touch: T.TOUCH_ROW, language: T.LANGUAGE_ROW, clear: T.CLEAR_ROW, back: T.BACK_ROW };
        const rows = Object.fromEntries(SETTINGS_ROWS.map(r => [r, line(S.LABEL_X, S.ROWS_Y[r], labels[r])])) as Record<SettingsRow, Phaser.GameObjects.Text>;
        const C = S.CELL;
        const bar = (y: number) => Array.from({ length: SETTINGS.STEPS }, (_, i) => {
            const cell = this.add.rectangle(S.BAR_X + i * (C.W + C.GAP), y, C.W, C.H, C.OFF).setOrigin(0, 0.5).setStrokeStyle(1, C.EDGE);
            screen.add(cell);
            return cell;
        });
        const cells = { music: bar(S.ROWS_Y.music), sfx: bar(S.ROWS_Y.sfx) };
        // Taps: a row is chosen (Clear and Back act at once); a bar sets the volume where it is tapped (its left edge = 0).
        SETTINGS_ROWS.forEach((r, i) => onTap(this, rows[r], `settings-${r}`, () => {
            const st = this.menu.settings;
            if (this.menu.screen !== 'settings' || st.asking || !this.ready()) return;
            if (st.row !== i) { st.row = i; this.apply([{ kind: 'move' }]); }
            if (r === 'touch' || r === 'language' || r === 'clear' || r === 'back') this.tap({ confirmPressed: true });
        }));
        for (const which of ['music', 'sfx'] as const) {
            const w = SETTINGS.STEPS * (C.W + C.GAP);
            const z = this.add.zone(S.BAR_X + w / 2, S.ROWS_Y[which], w + C.W, C.H + 2 * C.GAP + 8);
            screen.add(z);
            onTap(this, z, `bar-${which}`, pointer => {
                const st = this.menu.settings;
                if (this.menu.screen !== 'settings' || st.asking || !this.ready()) return;
                st.row = SETTINGS_ROWS.indexOf(which);
                this.setVolume(which, Math.min(SETTINGS.STEPS, Math.max(0, Math.ceil((pointer.x - S.BAR_X) / (C.W + C.GAP)))));
                this.showMenu();
            }, 0);
        }
        const percent = { music: line(S.PERCENT_X, S.ROWS_Y.music, ''), sfx: line(S.PERCENT_X, S.ROWS_Y.sfx, '') };
        const touchMode = line(S.VALUE_X, S.ROWS_Y.touch, T.touchMode(playerSettings.touch));
        onTap(this, touchMode, 'touch-mode', () => {
            if (this.menu.screen !== 'settings' || this.menu.settings.asking || !this.ready()) return;
            this.menu.settings.row = SETTINGS_ROWS.indexOf('touch');
            this.tap({ confirmPressed: true });
        });
        const language = line(S.VALUE_X, S.ROWS_Y.language, `<  ${TITLE.LANGUAGE.NAMES[playerSettings.language]}  >`);
        onTap(this, language, 'language-value', () => {
            if (this.menu.screen !== 'settings' || this.menu.settings.asking || !this.ready()) return;
            this.menu.settings.row = SETTINGS_ROWS.indexOf('language');
            this.tap({ confirmPressed: true });
        });
        const ask = [line(cx, S.ASK_Y, T.ASK, 0.5), line(cx, S.ASK_DETAIL_Y, T.ASK_DETAIL, 0.5)];
        const yes = line(cx - S.ANSWER_DX, S.ANSWERS_Y, T.YES, 0.5), no = line(cx + S.ANSWER_DX, S.ANSWERS_Y, T.NO, 0.5);
        const answer = (isYes: boolean) => () => {
            if (!this.menu.settings.asking) return;
            this.menu.settings.yes = isYes;
            this.tap({ confirmPressed: true });
        };
        onTap(this, yes, 'yes', answer(true), 10);
        onTap(this, no, 'no', answer(false), 10);
        const status = line(cx, S.STATUS_Y, T.CLEARED, 0.5);
        line(cx, S.HINT_Y, this.touch ? T.SETTINGS_HINT_TOUCH : T.SETTINGS_HINT, 0.5);
        const pointer = this.add.image(0, 0, ASSETS.CAT.head.key).setOrigin(1, 0.5);
        screen.add(pointer);
        this.set = { rows, cells, percent, touchMode, language, ask, yes, no, status, pointer };
        return screen;
    }

    /** The Settings screen as it stands: the chosen row (or answer) highlighted with the pointer, the volumes. */
    private renderSettings (): void
    {
        const M = TITLE.MENU, S = TITLE.SETTINGS, st = this.menu.settings, v = this.set;
        for (const r of SETTINGS_ROWS) {
            const chosen = !st.asking && st.item === r;
            v.rows[r].setColor(chosen ? M.CHOSEN_COLOR : M.COLOR).setAlpha(chosen || st.asking && r === 'clear' ? 1 : M.DIM_ALPHA);
        }
        for (const which of ['music', 'sfx'] as const) {
            v.cells[which].forEach((cell, i) => cell.setFillStyle(i < playerSettings[which] ? S.CELL.ON : S.CELL.OFF));
            v.percent[which].setText(TITLE.TEXT.percent(playerSettings[which], SETTINGS.STEPS));
        }
        for (const t of [...v.ask, v.yes, v.no]) t.setVisible(st.asking);
        v.yes.setColor(st.yes ? M.CHOSEN_COLOR : M.COLOR).setAlpha(st.yes ? 1 : M.DIM_ALPHA);
        v.no.setColor(st.yes ? M.COLOR : M.CHOSEN_COLOR).setAlpha(st.yes ? M.DIM_ALPHA : 1);
        v.status.setVisible(!st.asking && this.shownMs < this.clearedUntil);
        const at = st.asking ? (st.yes ? v.yes : v.no) : v.rows[st.item];
        const left = at.x - at.width * at.originX;
        v.pointer.setPosition(left - M.POINTER_GAP, at.y).setVisible(Math.floor(this.shownMs / TITLE.PROMPT_BLINK_MS) % 2 === 0);
    }

    /** The text lines of the open screen (top to bottom), or none in the main menu; exposed to the test API. */
    get screenLines (): string[]
    {
        if (this.menu.screen === 'menu') return [];
        return this.screens[this.menu.screen].list
            .filter((o): o is Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Text)
            .sort((a, b) => a.y - b.y || a.x - b.x)
            .map(t => t.text);
    }

    /** Controls: groups of keys, each move and ability with a little cat acting it out. */
    private createControlsScreen (): Phaser.GameObjects.Container
    {
        const C = TITLE.CONTROLS, chosen = TITLE.MENU.CHOSEN_COLOR;
        const screen = this.createScreen(TITLE.TEXT.CONTROLS_ITEM, []);
        for (const row of this.touch ? TITLE.TEXT.CONTROLS_TOUCH : TITLE.TEXT.CONTROLS) {
            let x = row.icon ? C.TEXT_X : C.LABEL_X;
            if (row.label) {
                const label = this.add.text(C.LABEL_X, row.y, row.label, this.style(TITLE.LINE_SIZE)).setColor(chosen);
                screen.add(label);
                x = C.LABEL_X + label.width + C.LABEL_GAP;
            }
            if (row.text) screen.add(this.add.text(x, row.y, row.text, this.style(TITLE.LINE_SIZE)));
            if (row.icon) {
                const cat = this.add.sprite(C.ICON_X, row.y + 16, ASSETS.CAT.idle.key, 0).setOrigin(0.5, 1);
                if (row.icon === 'run') cat.play(ANIM.CAT_RUN);
                if (row.icon === 'climb') cat.play(ANIM.CAT_CLIMB);
                cat.setData('baseY', cat.y);
                this.icons[row.icon] = cat;
                screen.add(cat);
            }
        }
        return screen;
    }

    /** The cats on the Controls screen at `ms`: one hops, one meows, one swipes (the runner and climber just play). */
    private actOut (ms: number): void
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

    /** A screen over the background: a dark panel, its name, the lines, and how to go back. */
    private createScreen (heading: string, lines: readonly string[]): Phaser.GameObjects.Container
    {
        const S = TITLE.SCREEN, cx = GAME.WIDTH / 2;
        const panel = this.add.rectangle(cx, (S.TOP + S.BOTTOM) / 2, S.WIDTH, S.BOTTOM - S.TOP, TITLE.PANEL.COLOR, TITLE.PANEL.ALPHA);
        const title = this.add.text(cx, S.HEADING_Y, heading, this.style(TITLE.ITEM_SIZE)).setOrigin(0.5, 0).setColor(TITLE.MENU.CHOSEN_COLOR);
        const back = this.add.text(cx + S.WIDTH / 2 - S.BACK_INSET, S.BACK_Y, this.touch ? TITLE.TEXT.BACK_TOUCH : TITLE.TEXT.BACK, this.style(TITLE.LINE_SIZE)).setOrigin(1, 0);
        onTap(this, back, `back-${heading}`, () => this.tap({ backPressed: true }));
        const parts: Phaser.GameObjects.GameObject[] = [panel, title, back];
        if (lines.length) parts.push(this.add.text(cx, S.BODY_Y, lines.join('\n'), { ...this.style(TITLE.LINE_SIZE), lineSpacing: TITLE.LINE_GAP }).setOrigin(0.5, 0));
        return this.add.container(0, 0, parts).setVisible(false);
    }

    /** The background in turn, and the next one fading in over it (the rest are not drawn). */
    private showBackdrop (): void
    {
        const B = TITLE.BACKDROP;
        const m = backdropAt(this.shownMs, this.backdrops.length, B.SHOW_MS, B.FADE_MS);
        this.backdrops.forEach((b, i) => {
            const front = i === m.next && m.t > 0 && i !== m.current;
            const a = i === m.current ? 1 : front ? m.t : 0;
            b.parallax.setDepthBase(front ? B.FRONT_DEPTH : B.BACK_DEPTH).setOpacity(a);
            b.ground.setDepth(front ? B.FRONT_GROUND_DEPTH : B.GROUND_DEPTH).setAlpha(a).setVisible(a > 0);
        });
        this.backdrop = { level: this.backdrops[m.current].level, next: this.backdrops[m.next].level, t: m.t };
    }

    /** Tile variants for the strips starting at world column `col`, so stones and flowers move with the ground. */
    private paintGround (col: number): void
    {
        if (col === this.groundCol) return;
        this.groundCol = col;
        const { TOP, FILL } = TITLE.GROUND_TILES;
        for (const { ground } of this.backdrops) ground.forEachTile(t => {
            t.index = tileVariant(t.y === 0 ? TOP : FILL, col + t.x, TITLE.GROUND_ROW + t.y, GROUND_TILES.VARIANTS, GROUND_TILES.PLAIN_SHARE);
        });
    }

    /** One screen (plus a tile to scroll into) of a level's ground: its top row, earth below. */
    private createGround (def: PlatformLevelDef): Phaser.Tilemaps.TilemapLayer
    {
        const cols = GAME.WIDTH / TILE + 1;
        const rows = Math.ceil(GAME.HEIGHT / TILE) - TITLE.GROUND_ROW;
        const { TOP, FILL } = TITLE.GROUND_TILES;
        const data = Array.from({ length: rows }, (_, r) => Array(cols).fill(r === 0 ? TOP : FILL));
        const map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
        const tileset = map.addTilesetImage(def.map, def.tiles.key, TILE, TILE, 0, 0, 1)!;
        return (map.createLayer(0, tileset, 0, TITLE.GROUND_ROW * TILE) as Phaser.Tilemaps.TilemapLayer).setScrollFactor(0);
    }
}
