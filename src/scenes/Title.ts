import Phaser, { Scene } from 'phaser';
import { ANIM, ASSETS, AUDIO, GAME, GROUND_TILES, LEVELS, PLATFORM_LEVELS, PROGRESS, SETTINGS, TILE, TITLE, levelDef, type PlatformLevelDef } from '../config/constants';
import { EV, events } from '../core/events';
import { AboutMenu, BadgesMenu, MENU_ITEMS, NO_KEYS, TitleMenu, type MenuAction, type MenuKeys, type TitleScreen } from '../core/menu';
import { backdropAt } from '../core/backdrop';
import { clearProgress, LANGUAGES, playerSettings, stepLanguage, stepVolume, type Language } from '../core/settings';
import { badges } from '../systems/Badges';
import { setLanguage } from '../systems/language';
import { tileVariant } from '../core/tiles';
import { browserStore, loadUnlocked, stepLevel } from '../core/progress';
import { SoundEffects } from '../systems/Audio';
import { Input } from '../systems/Input';
import { music } from '../systems/Music';
import { Parallax } from '../systems/Parallax';
import { onTap, touchControls } from '../systems/tap';
import { goFullscreen } from '../systems/orientation';
import { Logo, type LogoState } from '../systems/Logo';
import { ControlsPanel, createScreen, menuStyle, screenLines, SettingsPanel, setVolume, stepDifficultySetting, stepTouch, stepTouchLookSetting, toggleDpad, toggleStats, toggleVibrate } from '../systems/MenuScreens';
import { deviceRows } from '../systems/haptics';
import { AboutPanel, openLink } from '../systems/AboutPanel';
import { BadgesPanel } from '../systems/BadgesPanel';
import { applySkin, wearSkin, wornSkin } from '../systems/skins';
import { BADGE_IDS } from '../core/badges';
import { SKIN_IDS } from '../core/skins';
import { saveSettings } from '../core/settings';
import { startLevel } from './Story';

/** The bird has flown onto the logo once since the page loaded: a restarted title (a language switch, back from a level) has it sitting there. */
let logoBirdCame = false;

/**
 * Title screen: the platform levels' backgrounds drift by in turn, fading from one into the next (`backdropAt()` in
 * src/core/backdrop.ts), while the cat runs in place on a strip of that level's ground. Under the name a small menu
 * (M8, `TitleMenu` in src/core/menu.ts): Play / Continue (← → choose the level), Controls, Settings and About
 * (2026-12-18), each of the last three a screen of its own over the same background. Starting fades into the level. Everything can be tapped too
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
    readonly menu = new TitleMenu(new AboutMenu(TITLE.ABOUT.LINKS.length, TITLE.ABOUT.SCROLL_STEP),
        new BadgesMenu({ badges: BADGE_IDS.length, rewards: SKIN_IDS.length }, { badges: TITLE.BADGES.LIST.SHOWN, rewards: TITLE.BADGES.REWARDS.SHOWN }), deviceRows());
    private items: Record<(typeof MENU_ITEMS)[number], Phaser.GameObjects.Text>;
    private levelText: Phaser.GameObjects.Text;
    private pointer: Phaser.GameObjects.Image;
    private hint: Phaser.GameObjects.Text;
    /** The logo (2026-12-15): the letters of the language in force, the bird and the cat sitting on them. */
    private logo!: Logo;
    private runner: Phaser.GameObjects.Sprite;
    /** A touch screen: hints for tapping (the taps themselves work everywhere, a mouse click too). */
    private touch = false;
    /** Tap zones over the main menu's items and the level line's halves (shown only with the menu). */
    private menuZones: Phaser.GameObjects.Zone[] = [];
    /** On a touch screen (M19): the buttons' panels behind the items, and the level line's arrow buttons. */
    private menuPanels: Phaser.GameObjects.Graphics[] = [];
    /** On a touch screen: the line under the chosen item (TITLE.MENU.TOUCH.LOOK). */
    private underline: Phaser.GameObjects.Graphics | null = null;
    private levelArrows: { left: Phaser.GameObjects.GameObject[]; right: Phaser.GameObjects.GameObject[] } = { left: [], right: [] };
    /** The "SK | EN" shortcut in the main menu's corner (M10). */
    private languageShortcut: Phaser.GameObjects.Text[] = [];
    /** The Settings screen's rows (src/systems/MenuScreens.ts, shared with the pause). */
    private settingsPanel!: SettingsPanel;
    /** The Controls screen's rows, with the little cats acting them out. */
    private controlsPanel!: ControlsPanel;
    /** The About screen's pages (src/systems/AboutPanel.ts). */
    private aboutPanel!: AboutPanel;
    /** The Badges screen's pages (M18, src/systems/BadgesPanel.ts). */
    private badgesPanel!: BadgesPanel;
    /**
     * Enter (or R) on the About screen's Contact page is handled in the key's own event, so the link opens from a user
     * gesture (a popup outside one is blocked); the confirm the next frame reads from the same press is dropped.
     */
    private confirmedByKey = false;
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
        this.scrollX = 0;
        this.groundCol = -1;
        this.starting = false;
        this.confirmedByKey = false;
        this.menu.screen = 'menu';
        this.menu.selected = 0;
        if (data?.settingsRow !== undefined) {
            this.menu.selected = MENU_ITEMS.indexOf('settings');
            this.menu.screen = 'settings';
            this.menu.settings.reset();
            this.menu.settings.row = data.settingsRow;      // an index into SETTINGS_ROWS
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
        this.logo = this.createLogo();
        this.items = {
            play: this.add.text(cx, M.PLAY_Y, '', menuStyle(TITLE.ITEM_SIZE)).setOrigin(0.5),
            controls: this.add.text(cx, M.CONTROLS_Y, TITLE.TEXT.CONTROLS_ITEM, menuStyle(TITLE.ITEM_SIZE)).setOrigin(0.5),
            settings: this.add.text(cx, M.SETTINGS_Y, TITLE.TEXT.SETTINGS_ITEM, menuStyle(TITLE.ITEM_SIZE)).setOrigin(0.5),
            badges: this.add.text(cx, M.BADGES_Y, TITLE.TEXT.BADGES_ITEM, menuStyle(TITLE.ITEM_SIZE)).setOrigin(0.5),
            about: this.add.text(cx, M.ABOUT_Y, TITLE.TEXT.ABOUT_ITEM, menuStyle(TITLE.ITEM_SIZE)).setOrigin(0.5)
        };
        this.levelText = this.add.text(cx, M.LEVEL_Y, '', menuStyle(TITLE.LINE_SIZE)).setOrigin(0.5);
        this.pointer = this.add.image(0, 0, ASSETS.CAT.head.key).setOrigin(1, 0.5);
        this.hint = this.add.text(cx, M.HINT_Y, this.touch ? TITLE.TEXT.HINT_TOUCH : TITLE.TEXT.HINT, menuStyle(TITLE.LINE_SIZE)).setOrigin(0.5);
        // Taps: an item is chosen and confirmed at once; the level line's left half steps back, its right half on.
        this.menuZones = [];
        this.menuPanels = [];
        this.levelArrows = { left: [], right: [] };
        this.underline = null;
        const zone = (x: number, y: number, w: number, name: string, fn: () => void, h: number = M.TAP_H) => {
            const z = this.add.zone(x, y, w, h);
            onTap(this, z, name, fn, 0);
            this.menuZones.push(z);
            return z;
        };
        const choose = (i: number) => () => {
            if (this.menu.screen !== 'menu') return;
            this.menu.selected = i;
            this.tap({ confirmPressed: true });
        };
        const stepLevel = (keys: Partial<MenuKeys>) => () => { this.menu.selected = 0; this.tap(keys); };
        if (this.touch) {
            // M19: buttons for thumbs (see TITLE.MENU.TOUCH): Play big, the level's arrows beside its line, a 2 × 2 grid.
            // The look (TITLE.MENU.TOUCH.LOOK): Play on a soft pill, the arrows on discs, the other items plain text.
            const T = M.TOUCH, G = T.GRID, L = T.LOOK;
            const panel = (x: number, y: number, w: number, h: number, role: 'play' | 'arrow') => {
                const p = this.add.graphics({ x, y }).fillStyle(L.FILL, L.ALPHA);
                if (role === 'play') p.fillRoundedRect(-w / 2, -h / 2, w, h, Math.min(L.RADIUS, h / 2));
                else p.fillCircle(0, 0, h / 2 + 1);
                this.menuPanels.push(p);
                return p;
            };
            const at: Record<(typeof MENU_ITEMS)[number], [number, number, number, number]> = {
                play: [cx, T.PLAY.Y, T.PLAY.W, T.PLAY.H],
                controls: [cx - G.DX, G.ROWS_Y[0], G.W, G.H], settings: [cx + G.DX, G.ROWS_Y[0], G.W, G.H],
                badges: [cx - G.DX, G.ROWS_Y[1], G.W, G.H], about: [cx + G.DX, G.ROWS_Y[1], G.W, G.H]
            };
            MENU_ITEMS.forEach((item, i) => {
                const [x, y, w, h] = at[item];
                if (item === 'play') panel(x, y, w, h, 'play');
                this.items[item].setPosition(x, y);
                zone(x, y, w, item, choose(i), h);
            });
            this.levelText.setY(T.LEVEL_Y);
            for (const [side, dx, keys] of [['left', -1, { leftPressed: true }], ['right', 1, { rightPressed: true }]] as const) {
                const x = cx + dx * T.ARROW.DX;
                const p = panel(x, T.LEVEL_Y, T.ARROW.W, T.ARROW.H, 'arrow');
                const t = this.add.text(x, T.LEVEL_Y, side === 'left' ? '<' : '>', menuStyle(TITLE.ITEM_SIZE)).setOrigin(0.5);
                const z = zone(x, T.LEVEL_Y, T.ARROW.W, `level-${side}`, stepLevel(keys), T.ARROW.H);
                this.levelArrows[side] = [p, t, z];
            }
            for (const t of [...Object.values(this.items), this.levelText]) this.children.bringToTop(t);
            for (const side of ['left', 'right'] as const) this.children.bringToTop(this.levelArrows[side][1]);
            this.underline = this.add.graphics();
        } else {
            MENU_ITEMS.forEach((item, i) => zone(cx, this.items[item].y, M.TAP_W, item, choose(i)));
            zone(cx - M.TAP_W / 4, M.LEVEL_Y, M.TAP_W / 2, 'level-left', stepLevel({ leftPressed: true }));
            zone(cx + M.TAP_W / 4, M.LEVEL_Y, M.TAP_W / 2, 'level-right', stepLevel({ rightPressed: true }));
        }
        this.languageShortcut = this.createLanguageShortcut();
        this.screens = {
            controls: this.createControlsScreen(),
            settings: this.createSettingsScreen(),
            badges: this.createBadgesScreen(),
            about: this.createAboutScreen()
        };
        this.showMenu();

        this.controls = new Input(this);
        this.controls.reset();      // a key still held from the previous screen is not a new press here
        this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (e: KeyboardEvent) => this.confirmLinkByKey(e));
        new SoundEffects(this);     // the menu's clicks (it only hears menu events here)
        // On a phone, the first tap anywhere asks for full screen and sideways (only a tap may ask for it).
        this.input.on(Phaser.Input.Events.POINTER_UP, () => goFullscreen(this.scale));
        music.start(this, AUDIO.TITLE_MUSIC);
        this.cameras.main.fadeIn(TITLE.FADE_MS);
    }

    /**
     * The logo in place of the name (src/systems/Logo.ts): the language's letters centred, the bird and the cat on them.
     * The first title since the page loaded has the bird fly in (TITLE.LOGO.ARRIVAL); later ones have it sitting there.
     */
    private createLogo (): Logo
    {
        const L = TITLE.LOGO, language = playerSettings.language;
        const { x, y } = Logo.place(language, GAME.WIDTH / 2, L.TOP, L.BIRD_TOP);
        const A = L.ARRIVAL, arrive = !logoBirdCame;
        logoBirdCame = true;
        return new Logo(this, x, y, language, L, arrive ? { delayMs: A.DELAY_MS, flightMs: A.FLIGHT_MS, from: { dx: A.FROM.DX, dy: A.FROM.DY }, liftPx: A.LIFT_PX } : null);
    }

    /** The logo for the test API (src/systems/Logo.ts). */
    get logoState (): LogoState
    {
        return this.logo.state;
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
        // On a touch screen the items are buttons: the chosen one shows by its colour, without the pointer.
        this.pointer.setVisible(!this.touch && this.menu.screen === 'menu' && Math.floor(this.shownMs / TITLE.PROMPT_BLINK_MS) % 2 === 0);
        this.logo.update(this.shownMs);
        if (this.menu.screen === 'controls') this.controlsPanel.actOut(this.shownMs);
        if (this.menu.screen === 'settings') this.renderSettings();
        if (this.menu.screen === 'about') this.aboutPanel.render(this.shownMs);
        if (this.menu.screen === 'badges') this.badgesPanel.render(this.shownMs);

        let input = this.controls.read();
        if (this.confirmedByKey) {
            this.confirmedByKey = false;
            if (input.confirmPressed) input = { ...input, confirmPressed: false };      // that press opened the link already
        }
        music.handleKeys(input);
        if (!this.ready()) return;
        this.apply(this.menu.handle(input));
    }

    /** Keys and taps count only after a moment (a key still held from before) and not once the level is starting. */
    private ready (): boolean
    {
        return !this.starting && this.shownMs >= TITLE.INPUT_DELAY_MS;
    }

    /** Enter or R on the Contact page: the link opens now, inside the key's event (see `confirmedByKey`). */
    private confirmLinkByKey (e: KeyboardEvent): void
    {
        const K = Phaser.Input.Keyboard.KeyCodes;
        if (e.repeat || (e.keyCode !== K.ENTER && e.keyCode !== K.R)) return;
        if (this.menu.screen !== 'about' || this.menu.about.item !== 'contact' || !this.ready()) return;
        this.confirmedByKey = true;
        this.tap({ confirmPressed: true });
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
                camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => startLevel(this, this.selected, 'new'));
                camera.fadeOut(TITLE.FADE_MS);
                break;
            }
            case 'open':
            case 'close':
            case 'ask':
                events.emit(EV.MENU_SELECT, {});
                break;
            case 'cancel':
            case 'page':
                events.emit(EV.MENU_MOVE, {});
                break;
            case 'scroll':
                break;
            case 'link':
                openLink(TITLE.ABOUT.LINKS[action.index].url);
                events.emit(EV.MENU_SELECT, {});
                break;
            case 'wear':
                // A locked cat: nothing (only the pointer is there).
                if (wearSkin(this.textures, SKIN_IDS[action.index])) events.emit(EV.MENU_SELECT, {});
                break;
            case 'volume':
                setVolume(action.which, stepVolume(playerSettings[action.which], action.dir, SETTINGS.STEPS));
                break;
            case 'touch':
                // Hints, buttons and the Controls screen all follow the setting: draw the title again, back on this row.
                stepTouch(action.dir);
                this.scene.restart({ settingsRow: this.menu.settings.row });
                return;
            case 'language':
                // Every text on the title changes: draw it again, back on this row.
                this.switchLanguage(stepLanguage(playerSettings.language, action.dir), { settingsRow: this.menu.settings.row });
                return;
            case 'difficulty':
                stepDifficultySetting(action.dir);      // the lives of the next new game (Play) or retry
                break;
            case 'stats':
                toggleStats();
                break;
            case 'vibrate':
                toggleVibrate();
                break;
            case 'dpad':
                toggleDpad();
                break;
            case 'look':
                stepTouchLookSetting(action.dir);
                break;
            case 'clear':
                clearProgress(browserStore(), [PROGRESS.STORAGE_KEY, PROGRESS.TREASURES_KEY]);
                badges.clear();         // the badges go with the progress (M18), and the cats they gave
                if (playerSettings.skin !== 'grey') {
                    playerSettings.skin = 'grey';
                    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
                }
                if (wornSkin() !== 'grey') applySkin(this.textures, 'grey');
                this.unlocked = 1;
                this.selected = 1;
                this.settingsPanel.statusUntil = this.shownMs + TITLE.SETTINGS.STATUS_MS;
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
                const sep = this.add.text(x, L.Y, L.SEPARATOR, menuStyle(TITLE.LINE_SIZE)).setOrigin(1, 0.5).setAlpha(M.DIM_ALPHA);
                parts.push(sep);
                x -= sep.width + L.GAP;
            }
            const on = language === playerSettings.language;
            const code = this.add.text(x, L.Y, L.CODES[language], menuStyle(TITLE.LINE_SIZE)).setOrigin(1, 0.5)
                .setColor(on ? M.CHOSEN_COLOR : M.COLOR).setAlpha(on ? 1 : M.DIM_ALPHA);
            onTap(this, code, `language-${language}`, () => {
                if (this.menu.screen === 'menu' && this.ready()) this.switchLanguage(language);
            }, L.TAP_PAD);
            parts.push(code);
            x -= code.width + L.GAP;
        });
        return parts;
    }

    /** The menu (or the open screen): the chosen item highlighted with the pointer, the level line under Play. */
    private showMenu (): void
    {
        const M = TITLE.MENU, inMenu = this.menu.screen === 'menu';
        const n = this.selected, onPlay = this.menu.item === 'play';
        this.items.play.setText(this.unlocked > 1 && n === this.unlocked ? TITLE.TEXT.CONTINUE : TITLE.TEXT.PLAY);
        // On a touch screen the arrows are buttons of their own (shown while there is a level that way).
        this.levelText.setText(TITLE.TEXT.level(n, levelDef(n).name, !this.touch && onPlay && n > 1, !this.touch && onPlay && n < this.unlocked));
        for (const [key, text] of Object.entries(this.items) as [keyof typeof this.items, Phaser.GameObjects.Text][]) {
            const chosen = key === this.menu.item;
            text.setVisible(inMenu).setColor(chosen ? M.CHOSEN_COLOR : M.COLOR).setAlpha(chosen ? 1 : M.DIM_ALPHA);
        }
        this.levelText.setVisible(inMenu).setAlpha(onPlay ? 1 : M.DIM_ALPHA);
        if (this.underline) {
            const at = this.items[this.menu.item], L = M.TOUCH.LOOK;
            this.underline.clear().setVisible(inMenu && !onPlay).fillStyle(L.UNDERLINE)
                .fillRect(at.x - at.width / 2, at.y + at.height / 2 - 1, at.width, L.UNDERLINE_H);
        }
        this.hint.setVisible(inMenu);
        for (const t of this.languageShortcut) t.setVisible(inMenu);
        for (const z of this.menuZones) z.setVisible(inMenu);
        for (const p of this.menuPanels) p.setVisible(inMenu);
        for (const [side, can] of [['left', n > 1], ['right', n < this.unlocked]] as const) {
            for (const o of this.levelArrows[side]) (o as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible).setVisible(inMenu && can);
        }
        this.logo.setVisible(inMenu);
        this.runner.setVisible(inMenu);
        const at = this.items[this.menu.item];
        this.pointer.setPosition(at.x - at.width / 2 - M.POINTER_GAP, at.y);
        for (const [key, screen] of Object.entries(this.screens)) screen.setVisible(this.menu.screen === key);
        if (this.menu.screen === 'settings') this.renderSettings();
        if (this.menu.screen === 'about') this.aboutPanel.render(this.shownMs);
        if (this.menu.screen === 'badges') this.badgesPanel.render(this.shownMs);
    }

    /** Badges (M18): the badges earned and to earn, and the cats they reward — the pages of BadgesPanel. */
    private createBadgesScreen (): Phaser.GameObjects.Container
    {
        const screen = this.createScreen(TITLE.TEXT.BADGES_ITEM);
        this.badgesPanel = new BadgesPanel(this, screen, this.menu.badges, {
            open: () => this.menu.screen === 'badges' && this.ready(),
            tap: keys => this.tap(keys)
        }, this.touch);
        return screen;
    }

    /** The Badges screen's open page, chosen row and the lines shown; for the test API. */
    get badgesState (): { page: string; row: number; top: number; lines: string[] }
    {
        const b = this.menu.badges;
        return { page: b.item, row: b.row, top: b.top, lines: this.badgesPanel.shownLines };
    }

    /** About (2026-12-18): the author, contact links, how the game was made, the changes — the pages of AboutPanel. */
    private createAboutScreen (): Phaser.GameObjects.Container
    {
        const screen = this.createScreen(TITLE.TEXT.ABOUT_ITEM);
        this.aboutPanel = new AboutPanel(this, screen, this.menu.about, {
            open: () => this.menu.screen === 'about' && this.ready(),
            tap: keys => this.tap(keys)
        }, this.touch);
        return screen;
    }

    /** The About screen's open page, scroll and the lines of it in view; for the test API. */
    get aboutState (): { page: string; item: string | null; link: number; scroll: number; maxScroll: number; lines: string[] }
    {
        const a = this.menu.about;
        return { page: a.item, item: a.item === 'contact' ? TITLE.ABOUT.LINKS[a.link].id : null, link: a.link,
            scroll: a.scroll, maxScroll: a.maxScroll, lines: this.aboutPanel.shownLines };
    }

    /** Settings: Music and Sounds, Touch controls, Language, Clear progress (asks first), Back — the shared panel. */
    private createSettingsScreen (): Phaser.GameObjects.Container
    {
        const screen = this.createScreen(TITLE.TEXT.SETTINGS_ITEM);
        this.settingsPanel = new SettingsPanel(this, screen, this.menu.settings, {
            open: () => this.menu.screen === 'settings' && this.ready(),
            tap: keys => this.tap(keys)
        }, TITLE.SETTINGS, this.touch);
        return screen;
    }

    /** The Settings screen as it stands: the chosen row (or answer) highlighted with the pointer, the volumes. */
    private renderSettings (): void
    {
        this.settingsPanel.render(this.shownMs);
    }

    /** The text lines of the open screen (top to bottom), or none in the main menu; exposed to the test API. */
    get screenLines (): string[]
    {
        return this.menu.screen === 'menu' ? [] : screenLines(this.screens[this.menu.screen]);
    }

    /** Controls: groups of keys, each move and ability with a little cat acting it out. */
    private createControlsScreen (): Phaser.GameObjects.Container
    {
        const screen = this.createScreen(TITLE.TEXT.CONTROLS_ITEM);
        this.controlsPanel = new ControlsPanel(this, screen, this.touch ? TITLE.TEXT.CONTROLS_TOUCH : TITLE.TEXT.CONTROLS);
        return screen;
    }

    /** A screen over the background: a dark panel, its name, and how to go back. */
    private createScreen (heading: string): Phaser.GameObjects.Container
    {
        return createScreen(this, heading, this.touch, () => this.tap({ backPressed: true }));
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
