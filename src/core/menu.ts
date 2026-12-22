/**
 * The title screen's menu (M8): pure logic, no Phaser. The main menu lists Play (or Continue), Controls, Settings,
 * Badges (M18) and About (2026-12-18);
 * up/down moves the selection (wrapping around), confirm on Play starts the chosen level and on the others opens that
 * screen; back closes a screen (the main menu stays where it was). Left/right choose the level only on the Play row.
 */
export const MENU_ITEMS = ['play', 'controls', 'settings', 'badges', 'about'] as const;
export type MenuItem = typeof MENU_ITEMS[number];
export type TitleScreen = 'menu' | 'controls' | 'settings' | 'badges' | 'about';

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

/** The Settings screen's rows, top to bottom (the difficulty since 2026-12-18, the statistics since M17, the cross, the
 *  buttons' look and the vibration since M19: only on a touch screen, the vibration only where the browser can, see
 *  `settingsRows`). */
export const SETTINGS_ROWS = ['music', 'sfx', 'touch', 'dpad', 'look', 'vibrate', 'language', 'difficulty', 'stats', 'clear', 'back'] as const;
export type SettingsRow = typeof SETTINGS_ROWS[number];
/**
 * The pause's Settings rows (2026-12-12): all of the title's but clearing the progress (not in the middle of a level).
 * The language since 2026-12-18 (the level and its overlays re-text themselves on `language:change`); the difficulty
 * too, counting from the next new game or retry after the game was over (the lives of this run stay); the statistics
 * (M17), in force at once.
 */
export const PAUSE_SETTINGS_ROWS = ['music', 'sfx', 'touch', 'dpad', 'look', 'vibrate', 'language', 'difficulty', 'stats', 'back'] as const satisfies readonly SettingsRow[];

/** What the device has, for the rows that only some show (M19): a touch screen (the cross, the buttons' look), a vibration motor. */
export interface DeviceRows { look: boolean; vibrate: boolean }
export const NO_DEVICE_ROWS: Readonly<DeviceRows> = { look: false, vibrate: false };

/** The rows this device shows: without the cross and the buttons' look on a computer, without the vibration where it
 *  cannot vibrate. */
export const settingsRows = (rows: readonly SettingsRow[], has: Readonly<DeviceRows>): SettingsRow[] =>
    rows.filter(r => ((r !== 'look' && r !== 'dpad') || has.look) && (r !== 'vibrate' || has.vibrate));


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
    | { kind: 'difficulty'; dir: 1 | -1 }
    | { kind: 'stats' }
    | { kind: 'vibrate' }
    | { kind: 'dpad' }
    | { kind: 'look'; dir: 1 | -1 }
    | { kind: 'ask' }
    | { kind: 'clear' }
    | { kind: 'cancel' }
    // The About screen (2026-12-18): turned the page, scrolled it, opened the link of that index.
    | { kind: 'page' }
    | { kind: 'scroll' }
    | { kind: 'link'; index: number }
    // The Badges screen (M18): put on the cat of that row of the Rewards page (the scene checks it is unlocked).
    | { kind: 'wear'; index: number };

/** What the pause menu's keys did: the same as the title's, plus going on, starting the level again and leaving to the title. */
export type PauseAction = MenuAction | { kind: 'resume' } | { kind: 'restart' } | { kind: 'quit' };

/**
 * The Settings screen: up/down choose a row (Music, Sounds, Touch controls, Language, Difficulty, Statistics, Clear
 * progress, Back), left/right change a volume, the touch mode, the language or the difficulty (confirm steps those three on
 * too) or switch the statistics on or off (left, right and confirm all switch them), confirm
 * on "Clear progress" asks first (left/right choose Yes or No, No to start with; confirm answers, back takes it back),
 * confirm on Back or back anywhere else closes the screen.
 * M19: the screen shows `shown` rows at a time from `top` (a phone has more rows than fit): choosing a row out of view
 * scrolls to it; scrolling (wheel, swipe, the arrows) keeps the chosen row in view — as the Badges screen.
 */
export class SettingsMenu
{
    row = 0;
    /** The first row in view. */
    top = 0;
    private shownRows = Infinity;
    /** The "really clear the progress?" question is showing; `yes` = Yes is chosen. */
    asking = false;
    yes = false;

    /** `rows`: the rows this screen has, top to bottom (the title's all of them, the pause's fewer). */
    constructor (readonly rows: readonly SettingsRow[] = settingsRows(SETTINGS_ROWS, NO_DEVICE_ROWS)) {}

    get item (): SettingsRow
    {
        return this.rows[this.row];
    }

    /** How many rows are in view at a time (the panel says how many fit). */
    get shown (): number
    {
        return Math.max(1, Math.min(this.rows.length, this.shownRows));
    }

    set shown (n: number)
    {
        this.shownRows = n;
        this.follow();
    }

    /** The furthest `top` can go. */
    get maxTop (): number
    {
        return this.rows.length - this.shown;
    }

    /** Scrolls by `rows` (clamped), the chosen row kept in view; false when nothing moved. */
    scrollBy (rows: number): boolean
    {
        const top = Math.max(0, Math.min(this.maxTop, this.top + Math.round(rows)));
        if (top === this.top) return false;
        this.top = top;
        this.row = Math.max(top, Math.min(top + this.shown - 1, this.row));
        return true;
    }

    /** Scrolls just enough to show the chosen row. */
    follow (): void
    {
        if (this.row < this.top) this.top = this.row;
        else if (this.row >= this.top + this.shown) this.top = this.row - this.shown + 1;
        this.top = Math.max(0, Math.min(this.maxTop, this.top));
    }

    /** Chooses `row` (if this screen has it), scrolled into view. */
    select (row: SettingsRow): void
    {
        const i = this.rows.indexOf(row);
        if (i >= 0) this.row = i;
        this.follow();
    }

    reset (): void
    {
        this.row = 0;
        this.top = 0;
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
            this.row = (this.row + step + this.rows.length) % this.rows.length;
            this.follow();
            actions.push({ kind: 'move' });
        }
        const dir = (keys.rightPressed ? 1 : 0) - (keys.leftPressed ? 1 : 0);
        if (dir !== 0 && (this.item === 'music' || this.item === 'sfx')) actions.push({ kind: 'volume', which: this.item, dir: dir as 1 | -1 });
        if (dir !== 0 && this.item === 'touch') actions.push({ kind: 'touch', dir: dir as 1 | -1 });
        if (keys.confirmPressed && this.item === 'touch') actions.push({ kind: 'touch', dir: 1 });
        if (dir !== 0 && this.item === 'language') actions.push({ kind: 'language', dir: dir as 1 | -1 });
        if (keys.confirmPressed && this.item === 'language') actions.push({ kind: 'language', dir: 1 });
        if (dir !== 0 && this.item === 'difficulty') actions.push({ kind: 'difficulty', dir: dir as 1 | -1 });
        if (keys.confirmPressed && this.item === 'difficulty') actions.push({ kind: 'difficulty', dir: 1 });
        if ((dir !== 0 || keys.confirmPressed) && this.item === 'stats') actions.push({ kind: 'stats' });
        if ((dir !== 0 || keys.confirmPressed) && this.item === 'vibrate') actions.push({ kind: 'vibrate' });
        if ((dir !== 0 || keys.confirmPressed) && this.item === 'dpad') actions.push({ kind: 'dpad' });
        if (dir !== 0 && this.item === 'look') actions.push({ kind: 'look', dir: dir as 1 | -1 });
        if (keys.confirmPressed && this.item === 'look') actions.push({ kind: 'look', dir: 1 });
        if (keys.confirmPressed) {
            if (this.item === 'clear') { this.asking = true; this.yes = false; actions.push({ kind: 'ask' }); }
            if (this.item === 'back') actions.push({ kind: 'close' });
        }
        return actions;
    }
}

/** The About screen's pages (2026-12-18), in the order ← → go through them. */
export const ABOUT_PAGES = ['author', 'contact', 'making', 'changes'] as const;
export type AboutPage = typeof ABOUT_PAGES[number];

/**
 * The About screen (2026-12-18, pure): left/right turn the page (wrapping around), back closes the screen. On the Contact
 * page up/down choose a link (wrapping) and confirm opens it; on the other pages up/down scroll a page longer than the
 * screen by `step` px, kept between 0 and how far the scene says it can go (`setMaxScroll`). Every page keeps its scroll
 * until the screen is opened again.
 */
export class AboutMenu
{
    /** Index into ABOUT_PAGES. */
    page = 0;
    /** The chosen link on the Contact page (index into its links). */
    link = 0;
    private readonly scrolls: number[] = ABOUT_PAGES.map(() => 0);
    private readonly maxScrolls: number[] = ABOUT_PAGES.map(() => 0);

    /** `links`: how many links the Contact page has; `step`: px one up/down press scrolls. */
    constructor (readonly links: number, readonly step: number) {}

    get item (): AboutPage
    {
        return ABOUT_PAGES[this.page];
    }

    /** How far the open page is scrolled (px). */
    get scroll (): number
    {
        return this.scrolls[this.page];
    }

    /** How far the open page can scroll (px; 0 = it fits). */
    get maxScroll (): number
    {
        return this.maxScrolls[this.page];
    }

    /** Back to the start: the first page, the first link, nothing scrolled. */
    reset (): void
    {
        this.page = 0;
        this.link = 0;
        this.scrolls.fill(0);
    }

    /** How far `page` can scroll (its text's height less the view's), from the scene's layout. */
    setMaxScroll (page: AboutPage, px: number): void
    {
        const i = ABOUT_PAGES.indexOf(page);
        this.maxScrolls[i] = Math.max(0, px);
        this.scrolls[i] = Math.min(this.scrolls[i], this.maxScrolls[i]);
    }

    /** Opens `page` (a tap on its name); false when it is open already. */
    turnTo (page: AboutPage): boolean
    {
        const i = ABOUT_PAGES.indexOf(page);
        if (i < 0 || i === this.page) return false;
        this.page = i;
        return true;
    }

    /** Scrolls the open page by `px` (kept in its range); false when it did not move. */
    scrollBy (px: number): boolean
    {
        const before = this.scroll;
        this.scrolls[this.page] = Math.min(this.maxScroll, Math.max(0, before + px));
        return this.scroll !== before;
    }

    handle (keys: MenuKeys): MenuAction[]
    {
        if (keys.backPressed) return [{ kind: 'close' }];
        const actions: MenuAction[] = [];
        const dir = (keys.rightPressed ? 1 : 0) - (keys.leftPressed ? 1 : 0);
        if (dir !== 0) {
            this.page = (this.page + dir + ABOUT_PAGES.length) % ABOUT_PAGES.length;
            actions.push({ kind: 'page' });
        }
        const step = (keys.downPressed ? 1 : 0) - (keys.upPressed ? 1 : 0);
        if (this.item === 'contact') {
            if (step !== 0 && this.links > 0) {
                this.link = (this.link + step + this.links) % this.links;
                actions.push({ kind: 'move' });
            }
            if (keys.confirmPressed && this.links > 0) actions.push({ kind: 'link', index: this.link });
        } else if (step !== 0 && this.scrollBy(step * this.step)) {
            actions.push({ kind: 'scroll' });
        }
        return actions;
    }
}

/** The Badges screen's pages (M18): the badges, and the cats they reward. */
export const BADGE_PAGES = ['badges', 'rewards'] as const;
export type BadgePage = typeof BADGE_PAGES[number];

/**
 * The Badges screen (M18, pure): left/right turn the page (wrapping), up/down choose a row of the open page (wrapping;
 * every page keeps its row while the screen is open), confirm on a Rewards row asks to wear that cat, back closes.
 * A page shows `shown` rows at a time from `top` (2026-12-20: more badges than fit): choosing a row out of view scrolls
 * to it; scrolling (wheel, swipe, the arrows) keeps the chosen row in view.
 */
export class BadgesMenu
{
    /** Index into BADGE_PAGES. */
    page = 0;
    private readonly rows: number[] = BADGE_PAGES.map(() => 0);
    private readonly tops: number[] = BADGE_PAGES.map(() => 0);

    /** How many rows each page has (badges, cats), and how many it shows at a time (all when left out). */
    constructor (readonly counts: Readonly<Record<BadgePage, number>>, private readonly shownRows: Partial<Record<BadgePage, number>> = {}) {}

    /** How many rows of the open page are in view at a time. */
    get shown (): number
    {
        const n = this.counts[this.item];
        return Math.max(1, Math.min(n, this.shownRows[this.item] ?? n));
    }

    /** The first row of the open page in view. */
    get top (): number
    {
        return this.tops[this.page];
    }

    /** The furthest `top` can go. */
    get maxTop (): number
    {
        return Math.max(0, this.counts[this.item] - this.shown);
    }

    /** Scrolls the open page by `rows` (clamped), the chosen row kept in view; false when nothing moved. */
    scrollBy (rows: number): boolean
    {
        const top = Math.max(0, Math.min(this.maxTop, this.top + Math.round(rows)));
        if (top === this.top) return false;
        this.tops[this.page] = top;
        this.rows[this.page] = Math.max(top, Math.min(top + this.shown - 1, this.row));
        return true;
    }

    /** Scrolls just enough to show the chosen row. */
    private follow (): void
    {
        const r = this.row, top = this.top;
        if (r < top) this.tops[this.page] = r;
        else if (r >= top + this.shown) this.tops[this.page] = r - this.shown + 1;
    }

    get item (): BadgePage
    {
        return BADGE_PAGES[this.page];
    }

    /** The chosen row of the open page. */
    get row (): number
    {
        return this.rows[this.page];
    }

    /** Back to the start: the badges page, every page on its first row. */
    reset (): void
    {
        this.page = 0;
        this.rows.fill(0);
        this.tops.fill(0);
    }

    /** Opens `page` (a tap on its name); false when it is open already. */
    turnTo (page: BadgePage): boolean
    {
        const i = BADGE_PAGES.indexOf(page);
        if (i < 0 || i === this.page) return false;
        this.page = i;
        return true;
    }

    /** Chooses `row` of the open page (a tap on it); false when it was chosen already or is out of range. */
    choose (row: number): boolean
    {
        if (row < 0 || row >= this.counts[this.item] || row === this.row) return false;
        this.rows[this.page] = row;
        this.follow();
        return true;
    }

    handle (keys: MenuKeys): MenuAction[]
    {
        if (keys.backPressed) return [{ kind: 'close' }];
        const actions: MenuAction[] = [];
        const dir = (keys.rightPressed ? 1 : 0) - (keys.leftPressed ? 1 : 0);
        if (dir !== 0) {
            this.page = (this.page + dir + BADGE_PAGES.length) % BADGE_PAGES.length;
            actions.push({ kind: 'page' });
        }
        const step = (keys.downPressed ? 1 : 0) - (keys.upPressed ? 1 : 0);
        const n = this.counts[this.item];
        if (step !== 0 && n > 1) {
            this.rows[this.page] = (this.row + step + n) % n;
            this.follow();
            actions.push({ kind: 'move' });
        }
        if (keys.confirmPressed && this.item === 'rewards' && n > 0) actions.push({ kind: 'wear', index: this.row });
        return actions;
    }
}

export class TitleMenu
{
    screen: TitleScreen = 'menu';
    /** Index into MENU_ITEMS. */
    selected = 0;
    readonly settings: SettingsMenu;

    /** `about`: the About screen's pages (the scene gives it its number of links and its scroll step); `badges`: the
     *  Badges screen's (the scene gives it its numbers of badges and cats). */
    /** `device`: what the device has, for Settings' buttons' look and vibration rows (M19). */
    constructor (readonly about: AboutMenu = new AboutMenu(0, 0), readonly badges: BadgesMenu = new BadgesMenu({ badges: 0, rewards: 0 }), device: Readonly<DeviceRows> = NO_DEVICE_ROWS)
    {
        this.settings = new SettingsMenu(settingsRows(SETTINGS_ROWS, device));
    }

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
        if (this.screen === 'about' || this.screen === 'badges') {
            const actions = this[this.screen].handle(keys);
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
                if (this.item === 'about') this.about.reset();
                if (this.item === 'badges') this.badges.reset();
                actions.push({ kind: 'open', screen: this.item });
            }
        }
        return actions;
    }
}

/** The pause menu's items (2026-12-12; the level again since 2026-12-22), top to bottom, and its screens ('restart' =
 *  the question whether to start the level again). */
export const PAUSE_ITEMS = ['resume', 'controls', 'settings', 'restart', 'quit'] as const;
export type PauseItem = typeof PAUSE_ITEMS[number];
export type PauseScreen = 'menu' | 'controls' | 'settings' | 'restart';

/** One frame's keys in the pause: the menu keys plus pause (Esc / P) and quit (Q). */
export interface PauseKeys extends MenuKeys
{
    pausePressed: boolean;
    quitPressed: boolean;
}

/** No key pressed in the pause (a tap builds its keys on top of this). */
export const NO_PAUSE_KEYS: Readonly<PauseKeys> = { ...NO_KEYS, pausePressed: false, quitPressed: false };

/**
 * The pause menu (pure): Resume, Controls, Settings, Level again, Title screen. Up/down move (wrapping around), confirm
 * acts on the chosen item; Esc or P resumes from the menu itself and goes back to it from Controls or Settings; Q leaves
 * to the title from any screen. The Settings screen is the title's `SettingsMenu` with the pause's rows
 * (`PAUSE_SETTINGS_ROWS`). Level again (2026-12-22, the playtest: stuck in a wall, the only way out lost the run) asks
 * first, as clearing the progress does: Yes on the left, No on the right (chosen at first), confirm answers, Esc = No.
 */
export class PauseMenu
{
    screen: PauseScreen = 'menu';
    /** Index into PAUSE_ITEMS. */
    selected = 0;
    /** On the 'restart' question: Yes is chosen (No at first). */
    yes = false;
    readonly settings: SettingsMenu;

    /** `device`: what the device has, for Settings' buttons' look and vibration rows (M19). */
    constructor (device: Readonly<DeviceRows> = NO_DEVICE_ROWS)
    {
        this.settings = new SettingsMenu(settingsRows(PAUSE_SETTINGS_ROWS, device));
    }

    get item (): PauseItem
    {
        return PAUSE_ITEMS[this.selected];
    }

    /** Back to the start: the menu, Resume chosen. */
    reset (): void
    {
        this.screen = 'menu';
        this.selected = 0;
        this.yes = false;
        this.settings.reset();
    }

    /** Opens the Settings screen on `row` (the pause drawn again after the touch controls were switched). */
    openSettings (row: SettingsRow): void
    {
        this.screen = 'settings';
        this.selected = PAUSE_ITEMS.indexOf('settings');
        this.settings.reset();
        this.settings.select(row);
    }

    handle (keys: PauseKeys): PauseAction[]
    {
        if (keys.quitPressed) return [{ kind: 'quit' }];
        // Esc counts as both back and pause; P alone works the same way.
        const back = keys.backPressed || keys.pausePressed;
        if (this.screen === 'settings') {
            const actions = this.settings.handle({ ...keys, backPressed: back });
            if (actions.some(a => a.kind === 'close')) this.screen = 'menu';
            return actions;
        }
        if (this.screen === 'controls') {
            if (!back && !keys.confirmPressed) return [];
            this.screen = 'menu';
            return [{ kind: 'close' }];
        }
        if (this.screen === 'restart') {
            if (back) { this.screen = 'menu'; return [{ kind: 'cancel' }]; }
            const actions: PauseAction[] = [];
            if (keys.leftPressed !== keys.rightPressed) {
                const yes = keys.leftPressed;           // Yes on the left, No on the right
                if (yes !== this.yes) { this.yes = yes; actions.push({ kind: 'move' }); }
            }
            if (keys.confirmPressed) {
                this.screen = 'menu';
                actions.push(this.yes ? { kind: 'restart' } : { kind: 'cancel' });
            }
            return actions;
        }
        if (back) return [{ kind: 'resume' }];
        const actions: PauseAction[] = [];
        const step = (keys.downPressed ? 1 : 0) - (keys.upPressed ? 1 : 0);
        if (step !== 0) {
            this.selected = (this.selected + step + PAUSE_ITEMS.length) % PAUSE_ITEMS.length;
            actions.push({ kind: 'move' });
        }
        if (keys.confirmPressed) {
            const item = this.item;
            if (item === 'resume') actions.push({ kind: 'resume' });
            else if (item === 'quit') actions.push({ kind: 'quit' });
            else if (item === 'restart') {
                this.screen = 'restart';
                this.yes = false;
                actions.push({ kind: 'ask' });
            } else {
                this.screen = item;
                if (item === 'settings') this.settings.reset();
                actions.push({ kind: 'open', screen: item });
            }
        }
        return actions;
    }
}
