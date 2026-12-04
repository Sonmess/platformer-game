/**
 * The title screen's menu (M8): pure logic, no Phaser. The main menu lists Play (or Continue), Controls and Settings;
 * up/down moves the selection (wrapping around), confirm on Play starts the chosen level and on the others opens that
 * screen; back closes a screen (the main menu stays where it was). Left/right choose the level only on the Play row.
 */
export const MENU_ITEMS = ['play', 'controls', 'settings'] as const;
export type MenuItem = typeof MENU_ITEMS[number];
export type TitleScreen = 'menu' | 'controls' | 'settings';

export interface MenuKeys
{
    upPressed: boolean;
    downPressed: boolean;
    leftPressed: boolean;
    rightPressed: boolean;
    confirmPressed: boolean;
    backPressed: boolean;
}

/** No key pressed (a tap builds its keys on top of this). */
export const NO_KEYS: Readonly<MenuKeys> = { upPressed: false, downPressed: false, leftPressed: false, rightPressed: false, confirmPressed: false, backPressed: false };

/** The Settings screen's rows, top to bottom. */
export const SETTINGS_ROWS = ['music', 'sfx', 'touch', 'language', 'clear', 'back'] as const;
export type SettingsRow = typeof SETTINGS_ROWS[number];

/**
 * What one frame's keys did: moved the selection, chose a level, started the game, opened or closed a screen; on the
 * Settings screen also changed a volume, asked whether to clear the progress, cleared it, or took the question back.
 */
export type MenuAction =
    | { kind: 'move' }
    | { kind: 'level'; dir: 1 | -1 }
    | { kind: 'start' }
    | { kind: 'open'; screen: Exclude<TitleScreen, 'menu'> }
    | { kind: 'close' }
    | { kind: 'volume'; which: 'music' | 'sfx'; dir: 1 | -1 }
    | { kind: 'touch'; dir: 1 | -1 }
    | { kind: 'language'; dir: 1 | -1 }
    | { kind: 'ask' }
    | { kind: 'clear' }
    | { kind: 'cancel' };

/**
 * The Settings screen: up/down choose a row (Music, Sounds, Touch controls, Language, Clear progress, Back), left/right
 * change a volume, the touch mode or the language (confirm steps those two on too), confirm
 * on "Clear progress" asks first (left/right choose Yes or No, No to start with; confirm answers, back takes it back),
 * confirm on Back or back anywhere else closes the screen.
 */
export class SettingsMenu
{
    row = 0;
    /** The "really clear the progress?" question is showing; `yes` = Yes is chosen. */
    asking = false;
    yes = false;

    get item (): SettingsRow
    {
        return SETTINGS_ROWS[this.row];
    }

    reset (): void
    {
        this.row = 0;
        this.asking = false;
        this.yes = false;
    }

    handle (keys: MenuKeys): MenuAction[]
    {
        if (this.asking) {
            if (keys.backPressed) { this.asking = false; return [{ kind: 'cancel' }]; }
            const actions: MenuAction[] = [];
            if (keys.leftPressed !== keys.rightPressed) {
                const yes = keys.leftPressed;           // Yes on the left, No on the right
                if (yes !== this.yes) { this.yes = yes; actions.push({ kind: 'move' }); }
            }
            if (keys.confirmPressed) {
                this.asking = false;
                actions.push(this.yes ? { kind: 'clear' } : { kind: 'cancel' });
            }
            return actions;
        }
        if (keys.backPressed) return [{ kind: 'close' }];
        const actions: MenuAction[] = [];
        const step = (keys.downPressed ? 1 : 0) - (keys.upPressed ? 1 : 0);
        if (step !== 0) {
            this.row = (this.row + step + SETTINGS_ROWS.length) % SETTINGS_ROWS.length;
            actions.push({ kind: 'move' });
        }
        const dir = (keys.rightPressed ? 1 : 0) - (keys.leftPressed ? 1 : 0);
        if (dir !== 0 && (this.item === 'music' || this.item === 'sfx')) actions.push({ kind: 'volume', which: this.item, dir: dir as 1 | -1 });
        if (dir !== 0 && this.item === 'touch') actions.push({ kind: 'touch', dir: dir as 1 | -1 });
        if (keys.confirmPressed && this.item === 'touch') actions.push({ kind: 'touch', dir: 1 });
        if (dir !== 0 && this.item === 'language') actions.push({ kind: 'language', dir: dir as 1 | -1 });
        if (keys.confirmPressed && this.item === 'language') actions.push({ kind: 'language', dir: 1 });
        if (keys.confirmPressed) {
            if (this.item === 'clear') { this.asking = true; this.yes = false; actions.push({ kind: 'ask' }); }
            if (this.item === 'back') actions.push({ kind: 'close' });
        }
        return actions;
    }
}

export class TitleMenu
{
    screen: TitleScreen = 'menu';
    /** Index into MENU_ITEMS. */
    selected = 0;
    readonly settings = new SettingsMenu();

    get item (): MenuItem
    {
        return MENU_ITEMS[this.selected];
    }

    /**
     * Applies one frame's key presses, in order — up/down, then left/right (on Play), then confirm — so keys pressed
     * within the same frame all count (← and Enter together choose the level and start it). Returns what happened.
     */
    handle (keys: MenuKeys): MenuAction[]
    {
        if (this.screen === 'settings') {
            const actions = this.settings.handle(keys);
            if (actions.some(a => a.kind === 'close')) this.screen = 'menu';
            return actions;
        }
        if (this.screen !== 'menu') {
            if (!keys.backPressed && !keys.confirmPressed) return [];
            this.screen = 'menu';
            return [{ kind: 'close' }];
        }
        const actions: MenuAction[] = [];
        const step = (keys.downPressed ? 1 : 0) - (keys.upPressed ? 1 : 0);
        if (step !== 0) {
            this.selected = (this.selected + step + MENU_ITEMS.length) % MENU_ITEMS.length;
            actions.push({ kind: 'move' });
        }
        const dir = (keys.rightPressed ? 1 : 0) - (keys.leftPressed ? 1 : 0);
        if (dir !== 0 && this.item === 'play') actions.push({ kind: 'level', dir: dir as 1 | -1 });
        if (keys.confirmPressed) {
            if (this.item === 'play') actions.push({ kind: 'start' });
            else {
                this.screen = this.item;
                if (this.item === 'settings') this.settings.reset();
                actions.push({ kind: 'open', screen: this.item });
            }
        }
        return actions;
    }
}
