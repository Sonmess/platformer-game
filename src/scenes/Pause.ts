import Phaser, { Scene } from 'phaser';
import { ASSETS, GAME, PAUSE, SETTINGS, TITLE, levelIsSled } from '../config/constants';
import { state } from '../core/state';
import type { ControlRow } from '../config/texts';
import { EV, events } from '../core/events';
import { NO_PAUSE_KEYS, PAUSE_ITEMS, PauseMenu, type PauseAction, type PauseItem, type PauseKeys, type SettingsRow } from '../core/menu';
import { playerSettings, stepLanguage, stepVolume } from '../core/settings';
import { Input } from '../systems/Input';
import { ControlsPanel, createScreen, menuStyle, screenLines, SettingsPanel, setVolume, stepDifficultySetting, stepTouch, stepTouchLookSetting, toggleDpad, toggleStats, toggleVibrate } from '../systems/MenuScreens';
import { deviceRows } from '../systems/haptics';
import { setLanguage } from '../systems/language';
import { music } from '../systems/Music';
import { onTap, tapButton, touchControls } from '../systems/tap';
import { startLevel } from './Story';

/** Which kind of level is paused: its Controls screen lists only the keys that work there. */
export type PauseKind = 'platform' | 'boat' | 'run' | 'sled';

/**
 * Overlay launched by the level's scene (Game, River or Chase, passed as `level`), which pauses itself underneath
 * (physics, timers, tweens, animations and particles all stop with it). A small menu (2026-12-12, `PauseMenu` in
 * src/core/menu.ts): Resume, Controls (the keys of this kind of level), Settings (music, sounds, touch controls, language,
 * difficulty — the title's panel, src/systems/MenuScreens.ts), Level again (2026-12-22: after "Začať level odznova?",
 * the level from its start through `startLevel(…, 'replay')`, as R on the results: lives and run points as it began, no
 * story scene), Title screen. A language switch here (2026-12-18) draws the
 * pause again and emits `language:change` (setLanguage), so the Hud and the Touch scene re-text themselves; the level
 * underneath stays as it is, paused. A difficulty change counts from the next new game or retry (this run's lives stay). Up/down + Enter choose; Esc/P resume (and go back from a
 * screen), Q leaves, M mutes. On a touch screen the items are buttons (and the touch pause button resumes too).
 */
export class Pause extends Scene
{
    private controls: Input;
    /** The paused scene underneath. */
    level = 'Game';
    readonly menu = new PauseMenu(deviceRows());
    /** Buttons and tapping hints instead of keys (the touch controls are on). */
    private touch = false;
    private shownMs = 0;
    /** The menu's items: texts with a pointer (keys) or buttons (touch); the label of each to colour the chosen one. */
    private items: { item: PauseItem; label: Phaser.GameObjects.Text }[] = [];
    private pointer?: Phaser.GameObjects.Image;
    /** Everything of the menu itself (hidden while Controls or Settings is open). */
    private menuParts: Phaser.GameObjects.GameObject[] = [];
    private screens!: Record<'controls' | 'settings', Phaser.GameObjects.Container>;
    /** "Start the level again?": the question and its line (texts), shown instead of the menu. */
    private askParts: Phaser.GameObjects.GameObject[] = [];
    /** Its answers' labels (texts with keys, the buttons' labels on a touch screen). */
    private answers?: { yes: Phaser.GameObjects.Text; no: Phaser.GameObjects.Text };
    private controlsPanel!: ControlsPanel;
    private settingsPanel!: SettingsPanel;

    constructor ()
    {
        super('Pause');
    }

    /** `settingsRow`: open straight on Settings at that row (the pause drawn again after the touch controls changed). */
    init (data?: { level?: string; settingsRow?: SettingsRow })
    {
        this.level = data?.level ?? 'Game';
        this.shownMs = 0;
        this.items = [];
        this.menuParts = [];
        this.askParts = [];
        this.answers = undefined;
        this.pointer = undefined;
        this.menu.reset();
        if (data?.settingsRow) this.menu.openSettings(data.settingsRow);
        // Used once: Phaser keeps a scene's data for a later launch that passes none.
        this.sys.settings.data = {};
    }

    /** The kind of level paused underneath. */
    get kind (): PauseKind
    {
        return this.level === 'River' ? 'boat' : this.level === 'Chase' ? 'run' : levelIsSled(state.level) ? 'sled' : 'platform';
    }

    create ()
    {
        const cx = GAME.WIDTH / 2;
        this.touch = touchControls();
        this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, PAUSE.OVERLAY_COLOR, PAUSE.OVERLAY_ALPHA).setOrigin(0);
        const labels: Record<PauseItem, string> = {
            resume: PAUSE.TEXT.RESUME_BUTTON, controls: TITLE.TEXT.CONTROLS_ITEM, settings: TITLE.TEXT.SETTINGS_ITEM,
            restart: PAUSE.TEXT.RESTART_BUTTON, quit: PAUSE.TEXT.QUIT_BUTTON
        };
        if (this.touch) {
            const B = PAUSE.BUTTONS;
            this.menuParts.push(this.add.text(cx, B.TITLE_Y, PAUSE.TEXT.TITLE, menuStyle(PAUSE.TITLE_SIZE)).setOrigin(0.5));
            PAUSE_ITEMS.forEach((item, i) => {
                const button = tapButton(this, cx, B.FIRST_Y + i * B.STEP, labels[item], item, () => this.choose(i), 0, item === 'resume');
                this.items.push({ item, label: button.getByName('label') as Phaser.GameObjects.Text });
                this.menuParts.push(button);
            });
        } else {
            const M = PAUSE.MENU;
            this.menuParts.push(this.add.text(cx, M.TITLE_Y, PAUSE.TEXT.TITLE, menuStyle(PAUSE.TITLE_SIZE)).setOrigin(0.5));
            PAUSE_ITEMS.forEach((item, i) => {
                const label = this.add.text(cx, M.ITEM_Y + i * M.ITEM_GAP, labels[item], menuStyle(PAUSE.ITEM_SIZE)).setOrigin(0.5);
                // A mouse click works too: a zone over the item (as on the title), chosen and confirmed at once.
                const zone = this.add.zone(cx, label.y, M.TAP_W, M.TAP_H);
                onTap(this, zone, item, () => this.choose(i), 0);
                this.items.push({ item, label });
                this.menuParts.push(label, zone);
            });
            this.pointer = this.add.image(0, 0, ASSETS.CAT.head.key).setOrigin(1, 0.5);
            this.menuParts.push(
                this.pointer,
                this.add.text(cx, M.HINT_Y, TITLE.TEXT.HINT, menuStyle(PAUSE.LINE_SIZE)).setOrigin(0.5),
                this.add.text(cx, M.KEYS_Y, PAUSE.TEXT.KEYS, menuStyle(PAUSE.LINE_SIZE)).setOrigin(0.5)
            );
        }
        this.createAsk();
        const back = () => this.tap({ backPressed: true });
        this.screens = {
            controls: createScreen(this, TITLE.TEXT.CONTROLS_ITEM, this.touch, back, PAUSE.SCREEN),
            settings: createScreen(this, TITLE.TEXT.SETTINGS_ITEM, this.touch, back, PAUSE.SCREEN)
        };
        this.controlsPanel = new ControlsPanel(this, this.screens.controls, this.controlRows());
        this.settingsPanel = new SettingsPanel(this, this.screens.settings, this.menu.settings, {
            open: () => this.menu.screen === 'settings',
            tap: keys => this.tap(keys)
        }, PAUSE.SETTINGS, this.touch);
        this.show();

        this.controls = new Input(this);
        this.controls.reset();      // the Esc/P that opened the pause may still be held
        music.setDucked(true);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => music.setDucked(false));
    }

    update (_time: number, delta: number)
    {
        // Count from deltas: the scene clock's `now` is stale inside create() of a freshly started scene.
        this.shownMs += delta;
        const pointed = this.menu.screen === 'menu' || this.menu.screen === 'restart';
        this.pointer?.setVisible(pointed && Math.floor(this.shownMs / TITLE.PROMPT_BLINK_MS) % 2 === 0);
        if (this.menu.screen === 'controls') this.controlsPanel.actOut(this.shownMs);
        if (this.menu.screen === 'settings') this.settingsPanel.render(this.shownMs);

        const input = this.controls.read();
        music.handleKeys(input);
        this.apply(this.menu.handle(input));
    }

    /** The open screen's text lines (top to bottom), or none in the menu; exposed to the test API. */
    get screenLines (): string[]
    {
        if (this.menu.screen === 'restart') return [PAUSE.TEXT.RESTART_ASK, PAUSE.TEXT.RESTART_DETAIL, ...(this.answers ? [this.answers.yes.text, this.answers.no.text] : [])];
        return this.menu.screen === 'menu' ? [] : screenLines(this.screens[this.menu.screen]);
    }

    /** "Začať level odznova?" (hidden until asked): the question, what it means, Yes and No (buttons on a touch screen). */
    private createAsk (): void
    {
        const cx = GAME.WIDTH / 2, A = PAUSE.ASK, T = PAUSE.TEXT;
        this.askParts.push(
            this.add.text(cx, A.Y, T.RESTART_ASK, menuStyle(PAUSE.ITEM_SIZE)).setOrigin(0.5),
            this.add.text(cx, A.DETAIL_Y, T.RESTART_DETAIL, menuStyle(PAUSE.LINE_SIZE)).setOrigin(0.5)
        );
        const answer = (yes: boolean) => () => {
            if (this.menu.screen !== 'restart') return;
            this.menu.yes = yes;
            this.tap({ confirmPressed: true });
        };
        const at = (yes: boolean) => cx + (yes ? -A.ANSWER_DX : A.ANSWER_DX);
        if (this.touch) {
            const yes = tapButton(this, at(true), A.ANSWERS_Y, TITLE.TEXT.YES, 'restart-yes', answer(true));
            const no = tapButton(this, at(false), A.ANSWERS_Y, TITLE.TEXT.NO, 'restart-no', answer(false), 0, true);
            this.answers = { yes: yes.getByName('label') as Phaser.GameObjects.Text, no: no.getByName('label') as Phaser.GameObjects.Text };
            this.askParts.push(yes, no);
        } else {
            const yes = this.add.text(at(true), A.ANSWERS_Y, TITLE.TEXT.YES, menuStyle(PAUSE.ITEM_SIZE)).setOrigin(0.5);
            const no = this.add.text(at(false), A.ANSWERS_Y, TITLE.TEXT.NO, menuStyle(PAUSE.ITEM_SIZE)).setOrigin(0.5);
            onTap(this, yes, 'restart-yes', answer(true), 10);
            onTap(this, no, 'restart-no', answer(false), 10);
            this.answers = { yes, no };
            this.askParts.push(yes, no);
        }
    }

    /** The keys of this kind of level: a platform level's are the title's (without the boat's row); the boat and the
     *  bear's run have their own, plus the title's rows that hold everywhere. */
    private controlRows (): readonly ControlRow[]
    {
        const T = PAUSE.TEXT, title = this.touch ? TITLE.TEXT.CONTROLS_TOUCH : TITLE.TEXT.CONTROLS;
        const common = title.filter(r => r.common);
        switch (this.kind) {
            case 'boat': return [...(this.touch ? T.CONTROLS_BOAT_TOUCH : T.CONTROLS_BOAT), ...common];
            case 'run': return [...(this.touch ? T.CONTROLS_RUN_TOUCH : T.CONTROLS_RUN), ...common];
            case 'sled': return [...(this.touch ? T.CONTROLS_SLED_TOUCH : T.CONTROLS_SLED), ...common];
            default: return title.filter(r => !r.boat);
        }
    }

    /** A tapped (or clicked) item: chosen and confirmed at once. */
    private choose (i: number): void
    {
        if (this.menu.screen !== 'menu') return;
        this.menu.selected = i;
        this.tap({ confirmPressed: true });
    }

    /** A tap: the menu gets it as the keys it stands for. */
    private tap (keys: Partial<PauseKeys>): void
    {
        this.apply(this.menu.handle({ ...NO_PAUSE_KEYS, ...keys }));
    }

    /** What the menu did (from keys or taps): sounds, the settings, going on or leaving. */
    private apply (actions: PauseAction[]): void
    {
        if (actions.length === 0) return;
        for (const action of actions) switch (action.kind) {
            case 'move':
            case 'cancel':
                events.emit(EV.MENU_MOVE, {});
                break;
            case 'open':
            case 'ask':
            case 'close':
                events.emit(EV.MENU_SELECT, {});
                break;
            case 'volume':
                setVolume(action.which, stepVolume(playerSettings[action.which], action.dir, SETTINGS.STEPS));
                break;
            case 'touch':
                // Buttons, hints and the Controls rows all follow the setting: draw the pause again, back on this row.
                stepTouch(action.dir);
                this.scene.restart({ level: this.level, settingsRow: 'touch' });
                return;
            case 'language':
                // Every text of the pause changes: draw it again, back on this row (the Hud and Touch follow the event).
                setLanguage(stepLanguage(playerSettings.language, action.dir));
                events.emit(EV.MENU_SELECT, {});
                this.scene.restart({ level: this.level, settingsRow: 'language' });
                return;
            case 'difficulty':
                stepDifficultySetting(action.dir);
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
            case 'resume':
                this.resume();
                return;
            case 'restart':
                this.restart();
                return;
            case 'quit':
                this.quit();
                return;
            default:
                break;      // the title's own (level, start, clearing) never come from the pause's rows
        }
        this.show();
    }

    /** The menu or the open screen: the chosen item highlighted (with the pointer when played by keys). */
    private show (): void
    {
        const M = TITLE.MENU, inMenu = this.menu.screen === 'menu';
        for (const part of this.menuParts) (part as unknown as Phaser.GameObjects.Components.Visible).setVisible(inMenu);
        const asking = this.menu.screen === 'restart';
        for (const part of this.askParts) (part as unknown as Phaser.GameObjects.Components.Visible).setVisible(asking);
        if (this.answers) {
            const { yes } = this.menu;
            this.answers.yes.setColor(yes ? M.CHOSEN_COLOR : M.COLOR);
            this.answers.no.setColor(yes ? M.COLOR : M.CHOSEN_COLOR);
            if (!this.touch) {
                this.answers.yes.setAlpha(yes ? 1 : M.DIM_ALPHA);
                this.answers.no.setAlpha(yes ? M.DIM_ALPHA : 1);
            }
        }
        for (const { item, label } of this.items) {
            const chosen = item === this.menu.item;
            label.setColor(chosen ? M.CHOSEN_COLOR : M.COLOR);
            if (!this.touch) label.setAlpha(chosen ? 1 : M.DIM_ALPHA);
        }
        const at = asking ? (this.menu.yes ? this.answers?.yes : this.answers?.no) : this.items.find(i => i.item === this.menu.item)?.label;
        if (at && this.pointer) this.pointer.setPosition(at.x - at.width / 2 - M.POINTER_GAP, at.y);
        this.screens.controls.setVisible(this.menu.screen === 'controls');
        this.screens.settings.setVisible(this.menu.screen === 'settings');
        if (this.menu.screen === 'settings') this.settingsPanel.render(this.shownMs);
    }

    private resume (): void
    {
        this.scene.resume(this.level);
        this.scene.resume('Hud');
        this.scene.stop();
    }

    /** The level again from its start (as R on the results: `state.enter('replay')`, no story scene before it). */
    private restart (): void
    {
        events.emit(EV.LEVEL_RESTART, {});  // the level is still up (paused): the statistics read where the cat was
        this.scene.stop('Hud');
        this.scene.stop(this.level);
        startLevel(this, state.level, 'replay');    // stops the pause too
    }

    private quit (): void
    {
        events.emit(EV.LEVEL_QUIT, {});     // the level is still up (paused): the statistics read where the cat was
        this.scene.stop('Hud');
        this.scene.stop(this.level);
        this.scene.start('Title');
    }
}
