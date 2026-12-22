import { describe, expect, it } from 'vitest';
import { BadgesMenu, MENU_ITEMS, NO_PAUSE_KEYS, PAUSE_ITEMS, PAUSE_SETTINGS_ROWS, PauseMenu, SettingsMenu, TitleMenu, type MenuKeys, type PauseKeys, SETTINGS_ROWS, NO_DEVICE_ROWS, settingsRows } from '../../src/core/menu';

const NONE: MenuKeys = { upPressed: false, downPressed: false, leftPressed: false, rightPressed: false, confirmPressed: false, backPressed: false };
const press = (k: Partial<MenuKeys>): MenuKeys => ({ ...NONE, ...k });

describe('the title menu', () => {
    it('starts on Play in the main menu, and no keys do nothing', () => {
        const m = new TitleMenu();
        expect(m).toMatchObject({ screen: 'menu', item: 'play' });
        expect(m.handle(NONE)).toEqual([]);
    });

    it('up and down move through the items, wrapping around', () => {
        const m = new TitleMenu();
        expect(m.handle(press({ downPressed: true }))).toEqual([{ kind: 'move' }]);
        expect(m.item).toBe('controls');
        m.handle(press({ downPressed: true }));
        expect(m.item).toBe('settings');
        m.handle(press({ downPressed: true }));
        expect(m.item).toBe('badges');
        m.handle(press({ downPressed: true }));
        expect(m.item).toBe('about');
        m.handle(press({ downPressed: true }));
        expect(m.item).toBe('play');
        m.handle(press({ upPressed: true }));
        expect(m.item).toBe(MENU_ITEMS[MENU_ITEMS.length - 1]);
    });

    it('left and right choose the level only on the Play row', () => {
        const m = new TitleMenu();
        expect(m.handle(press({ rightPressed: true }))).toEqual([{ kind: 'level', dir: 1 }]);
        expect(m.handle(press({ leftPressed: true }))).toEqual([{ kind: 'level', dir: -1 }]);
        m.handle(press({ downPressed: true }));
        expect(m.handle(press({ rightPressed: true }))).toEqual([]);
    });

    it('confirm on Play starts the game; on the others it opens their screen', () => {
        const m = new TitleMenu();
        expect(m.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'start' }]);
        m.handle(press({ downPressed: true }));
        expect(m.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'open', screen: 'controls' }]);
        expect(m.screen).toBe('controls');
    });

    it('on Controls only back (or confirm) does anything: it returns to the menu on the same item', () => {
        const m = new TitleMenu();
        m.handle(press({ downPressed: true }));                                 // to Controls
        m.handle(press({ confirmPressed: true }));
        expect(m.screen).toBe('controls');
        expect(m.handle(press({ downPressed: true, rightPressed: true }))).toEqual([]);
        expect(m.handle(press({ backPressed: true }))).toEqual([{ kind: 'close' }]);
        expect(m).toMatchObject({ screen: 'menu', item: 'controls' });
    });

    it('Settings opens on its first row each time, and back closes it to the menu on Settings', () => {
        const m = new TitleMenu();
        m.handle(press({ upPressed: true }));                   // About is the last item since 2026-12-18, Badges before it (M18)
        m.handle(press({ upPressed: true }));
        m.handle(press({ upPressed: true }));
        m.handle(press({ confirmPressed: true }));
        expect(m.screen).toBe('settings');
        m.handle(press({ downPressed: true }));
        expect(m.settings.item).toBe('sfx');
        expect(m.handle(press({ backPressed: true }))).toEqual([{ kind: 'close' }]);
        expect(m).toMatchObject({ screen: 'menu', item: 'settings' });
        m.handle(press({ confirmPressed: true }));
        expect(m.settings.item).toBe('music');
    });

    it('keys pressed in the same frame all count, in order: move, choose the level, confirm', () => {
        const m = new TitleMenu();
        expect(m.handle(press({ leftPressed: true, confirmPressed: true }))).toEqual([{ kind: 'level', dir: -1 }, { kind: 'start' }]);
        expect(m.handle(press({ downPressed: true, confirmPressed: true }))).toEqual([{ kind: 'move' }, { kind: 'open', screen: 'controls' }]);
    });

    it('back in the main menu does nothing', () => {
        const m = new TitleMenu();
        expect(m.handle(press({ backPressed: true }))).toEqual([]);
        expect(m.screen).toBe('menu');
    });
});

describe('the Badges screen scrolls (2026-12-20)', () => {
    const keys = press;
    it('shows a window of rows; moving out of it scrolls just enough, wrapping too', () => {
        const m = new BadgesMenu({ badges: 10, rewards: 5 }, { badges: 7 });
        expect([m.shown, m.top, m.maxTop]).toEqual([7, 0, 3]);
        for (let i = 0; i < 6; i++) m.handle(keys({ downPressed: true }));
        expect([m.row, m.top]).toEqual([6, 0]);
        m.handle(keys({ downPressed: true }));
        expect([m.row, m.top]).toEqual([7, 1]);
        m.handle(keys({ upPressed: true }));
        expect([m.row, m.top]).toEqual([6, 1]);
        m.reset();
        m.handle(keys({ upPressed: true }));                    // wraps to the last: the window goes to the end
        expect([m.row, m.top]).toEqual([9, 3]);
        m.handle(keys({ downPressed: true }));
        expect([m.row, m.top]).toEqual([0, 0]);
        expect(m.choose(9)).toBe(true);                         // a tap on a row (only rows in view are tappable)
        expect(m.top).toBe(3);
    });
    it('scrolling keeps within the list and the chosen row in view; a page without more rows does not scroll', () => {
        const m = new BadgesMenu({ badges: 10, rewards: 5 }, { badges: 7 });
        expect(m.scrollBy(-1)).toBe(false);
        expect(m.scrollBy(2)).toBe(true);
        expect([m.top, m.row]).toEqual([2, 2]);                 // row 0 left the view: the first row in view is chosen
        expect(m.scrollBy(10)).toBe(true);
        expect([m.top, m.row]).toEqual([3, 3]);
        expect(m.choose(9)).toBe(true);
        expect(m.scrollBy(-3)).toBe(true);
        expect([m.top, m.row]).toEqual([0, 6]);                 // the last row in view
        m.turnTo('rewards');
        expect([m.shown, m.maxTop, m.scrollBy(1)]).toEqual([5, 0, false]);
    });
});

describe('the Badges screen (M18)', () => {
    const open = () => {
        const m = new TitleMenu(undefined, new BadgesMenu({ badges: 8, rewards: 5 }));
        m.selected = MENU_ITEMS.indexOf('badges');
        expect(m.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'open', screen: 'badges' }]);
        return m;
    };

    it('opens on the badges page, first row; up and down choose a row, wrapping', () => {
        const m = open();
        expect(m.badges).toMatchObject({ item: 'badges', row: 0 });
        expect(m.handle(press({ upPressed: true }))).toEqual([{ kind: 'move' }]);
        expect(m.badges.row).toBe(7);
        m.handle(press({ downPressed: true }));
        expect(m.badges.row).toBe(0);
        expect(m.handle(press({ confirmPressed: true }))).toEqual([]);           // nothing to wear on the badges page
    });

    it('left and right turn to the rewards page; each page keeps its row; confirm there asks to wear that cat', () => {
        const m = open();
        m.handle(press({ downPressed: true }));
        expect(m.handle(press({ rightPressed: true }))).toEqual([{ kind: 'page' }]);
        expect(m.badges).toMatchObject({ item: 'rewards', row: 0 });
        m.handle(press({ downPressed: true }));
        m.handle(press({ downPressed: true }));
        expect(m.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'wear', index: 2 }]);
        m.handle(press({ leftPressed: true }));
        expect(m.badges).toMatchObject({ item: 'badges', row: 1 });
        m.handle(press({ leftPressed: true }));
        expect(m.badges.item).toBe('rewards');                                   // round and round
    });

    it('a tap turns to a page or chooses a row; back closes the screen, and it opens afresh', () => {
        const m = open();
        expect(m.badges.turnTo('rewards')).toBe(true);
        expect(m.badges.turnTo('rewards')).toBe(false);
        expect(m.badges.choose(4)).toBe(true);
        expect(m.badges.choose(5)).toBe(false);
        expect(m.handle(press({ backPressed: true }))).toEqual([{ kind: 'close' }]);
        expect(m).toMatchObject({ screen: 'menu', item: 'badges' });
        m.handle(press({ confirmPressed: true }));
        expect(m.badges).toMatchObject({ item: 'badges', row: 0 });
    });
});

describe('the Settings screen', () => {
    it('up and down choose a row (wrapping); left and right change only the volumes', () => {
        const s = new SettingsMenu();
        expect(s.item).toBe('music');
        expect(s.handle(press({ rightPressed: true }))).toEqual([{ kind: 'volume', which: 'music', dir: 1 }]);
        s.handle(press({ downPressed: true }));
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'volume', which: 'sfx', dir: -1 }]);
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('touch');
        expect(s.handle(press({ rightPressed: true }))).toEqual([{ kind: 'touch', dir: 1 }]);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'touch', dir: 1 }]);
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('language');
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'language', dir: -1 }]);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'language', dir: 1 }]);
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('difficulty');
        expect(s.handle(press({ rightPressed: true }))).toEqual([{ kind: 'difficulty', dir: 1 }]);
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'difficulty', dir: -1 }]);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'difficulty', dir: 1 }]);
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('stats');                           // M17: left, right and Enter all switch it
        expect(s.handle(press({ rightPressed: true }))).toEqual([{ kind: 'stats' }]);
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'stats' }]);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'stats' }]);
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('clear');
        expect(s.handle(press({ rightPressed: true }))).toEqual([]);
        s.handle(press({ downPressed: true }));
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('music');
    });

    it('clearing the progress asks first, with No chosen; left picks Yes, confirm clears', () => {
        const s = new SettingsMenu();
        s.row = s.rows.indexOf('clear');
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'ask' }]);
        expect(s).toMatchObject({ asking: true, yes: false });
        expect(s.handle(press({ downPressed: true }))).toEqual([]);                 // the rows wait while it asks
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'move' }]);
        expect(s.yes).toBe(true);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'clear' }]);
        expect(s.asking).toBe(false);
    });

    it('No, or back, takes the question back without clearing', () => {
        const s = new SettingsMenu();
        s.row = s.rows.indexOf('clear');
        s.handle(press({ confirmPressed: true }));
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'cancel' }]);
        s.handle(press({ confirmPressed: true }));
        s.handle(press({ leftPressed: true }));
        expect(s.handle(press({ backPressed: true }))).toEqual([{ kind: 'cancel' }]);
        expect(s.asking).toBe(false);
    });

    it('confirm on Back, or back on any row, closes the screen', () => {
        const s = new SettingsMenu();
        expect(s.handle(press({ backPressed: true }))).toEqual([{ kind: 'close' }]);
        s.row = s.rows.indexOf('back');
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'close' }]);
    });
});

describe('the pause menu', () => {
    const key = (k: Partial<PauseKeys>): PauseKeys => ({ ...NO_PAUSE_KEYS, ...k });
    /** Esc counts as both back and pause (Input maps it to both). */
    const ESC = key({ backPressed: true, pausePressed: true });

    it('starts on Resume; up and down move through the items, wrapping around', () => {
        const m = new PauseMenu();
        expect(m).toMatchObject({ screen: 'menu', item: 'resume' });
        expect(m.handle(NO_PAUSE_KEYS)).toEqual([]);
        expect(m.handle(key({ downPressed: true }))).toEqual([{ kind: 'move' }]);
        expect(m.item).toBe('controls');
        m.handle(key({ upPressed: true }));
        m.handle(key({ upPressed: true }));
        expect(m.item).toBe(PAUSE_ITEMS[PAUSE_ITEMS.length - 1]);
    });

    it('Esc or P resumes from the menu; Enter on Resume too, on Title screen it quits', () => {
        const m = new PauseMenu();
        expect(m.handle(ESC)).toEqual([{ kind: 'resume' }]);
        expect(m.handle(key({ pausePressed: true }))).toEqual([{ kind: 'resume' }]);
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'resume' }]);
        m.handle(key({ upPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'quit' }]);
    });

    it('Level again (2026-12-22) asks first: No chosen; left = Yes, confirm restarts; No, Esc or P go back to the menu', () => {
        const m = new PauseMenu();
        expect(PAUSE_ITEMS).toEqual(['resume', 'controls', 'settings', 'restart', 'quit']);
        for (let i = 0; i < 3; i++) m.handle(key({ downPressed: true }));
        expect(m.item).toBe('restart');
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'ask' }]);
        expect(m).toMatchObject({ screen: 'restart', yes: false });
        expect(m.handle(key({ downPressed: true }))).toEqual([]);           // up and down do nothing here
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'cancel' }]);
        expect(m).toMatchObject({ screen: 'menu', item: 'restart' });
        m.handle(key({ confirmPressed: true }));
        expect(m.handle(key({ leftPressed: true }))).toEqual([{ kind: 'move' }]);
        expect(m.yes).toBe(true);
        expect(m.handle(key({ leftPressed: true }))).toEqual([]);           // already on Yes
        expect(m.handle(ESC)).toEqual([{ kind: 'cancel' }]);
        expect(m.screen).toBe('menu');
        m.handle(key({ confirmPressed: true }));
        expect(m.yes).toBe(false);                                          // asked again: No again
        m.handle(key({ leftPressed: true }));
        m.handle(key({ rightPressed: true }));
        expect(m.yes).toBe(false);
        expect(m.handle(key({ pausePressed: true }))).toEqual([{ kind: 'cancel' }]);
        m.handle(key({ confirmPressed: true }));
        m.handle(key({ leftPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'restart' }]);
        m.handle(key({ confirmPressed: true }));
        expect(m.handle(key({ quitPressed: true }))).toEqual([{ kind: 'quit' }]);    // Q leaves from the question too
    });

    it('Controls opens its screen; Esc, P or Enter go back to the menu, still on Controls', () => {
        const m = new PauseMenu();
        m.handle(key({ downPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'open', screen: 'controls' }]);
        expect(m.screen).toBe('controls');
        expect(m.handle(key({ downPressed: true }))).toEqual([]);
        expect(m.handle(ESC)).toEqual([{ kind: 'close' }]);
        expect(m).toMatchObject({ screen: 'menu', item: 'controls' });
        m.handle(key({ confirmPressed: true }));
        expect(m.handle(key({ pausePressed: true }))).toEqual([{ kind: 'close' }]);
        m.handle(key({ confirmPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'close' }]);
    });

    it('Settings has the volumes, the touch controls, the language, the difficulty, the statistics and Back (no clearing); Esc goes back to the menu', () => {
        const m = new PauseMenu();
        m.handle(key({ downPressed: true }));
        m.handle(key({ downPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'open', screen: 'settings' }]);
        expect(m.settings.rows).toEqual(settingsRows(PAUSE_SETTINGS_ROWS, NO_DEVICE_ROWS));
        expect(m.settings.item).toBe('music');
        expect(m.handle(key({ leftPressed: true }))).toEqual([{ kind: 'volume', which: 'music', dir: -1 }]);
        m.handle(key({ downPressed: true }));
        m.handle(key({ downPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'touch', dir: 1 }]);
        m.handle(key({ downPressed: true }));
        expect(m.settings.item).toBe('language');
        expect(m.handle(key({ rightPressed: true }))).toEqual([{ kind: 'language', dir: 1 }]);
        m.handle(key({ downPressed: true }));
        expect(m.settings.item).toBe('difficulty');
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'difficulty', dir: 1 }]);
        m.handle(key({ downPressed: true }));
        expect(m.settings.item).toBe('stats');
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'stats' }]);
        m.handle(key({ downPressed: true }));
        expect(m.settings.item).toBe('back');
        expect(m.settings.rows).not.toContain('clear');
        m.handle(key({ downPressed: true }));
        expect(m.settings.item).toBe('music');                  // wraps over the pause's seven rows
        expect(m.handle(ESC)).toEqual([{ kind: 'close' }]);
        expect(m).toMatchObject({ screen: 'menu', item: 'settings' });
        m.handle(key({ confirmPressed: true }));
        m.handle(key({ upPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'close' }]);
        expect(m.screen).toBe('menu');
    });

    it('Q leaves to the title from any screen', () => {
        const m = new PauseMenu();
        expect(m.handle(key({ quitPressed: true }))).toEqual([{ kind: 'quit' }]);
        m.openSettings('touch');
        expect(m).toMatchObject({ screen: 'settings', item: 'settings' });
        expect(m.settings.item).toBe('touch');
        expect(m.handle(key({ quitPressed: true }))).toEqual([{ kind: 'quit' }]);
    });

    it('reset() goes back to the menu on Resume', () => {
        const m = new PauseMenu();
        m.openSettings('sfx');
        m.reset();
        expect(m).toMatchObject({ screen: 'menu', item: 'resume' });
        expect(m.settings.item).toBe('music');
    });
});

describe('a Settings screen with fewer rows', () => {
    it('select() picks a row by name; one it does not have changes nothing', () => {
        const s = new SettingsMenu(PAUSE_SETTINGS_ROWS);
        s.select('back');
        expect(s.item).toBe('back');
        s.select('clear');
        expect(s.item).toBe('back');
        expect(new SettingsMenu().rows).toEqual(settingsRows(SETTINGS_ROWS, NO_DEVICE_ROWS));
    });
});

describe('the touch screen\'s rows (M19): the cross, the buttons\' look and the vibration', () => {
    it('only on a touch screen (the vibration only where it can vibrate), right under the touch controls', () => {
        for (const m of [new TitleMenu().settings, new PauseMenu().settings]) {
            expect(m.rows).not.toContain('look');
            expect(m.rows).not.toContain('dpad');
            expect(m.rows).not.toContain('vibrate');
        }
        const iphone = { look: true, vibrate: false }, android = { look: true, vibrate: true };
        expect(new PauseMenu(iphone).settings.rows).toEqual(['music', 'sfx', 'touch', 'dpad', 'look', 'language', 'difficulty', 'stats', 'back']);
        expect(new TitleMenu(undefined, undefined, android).settings.rows).toEqual(SETTINGS_ROWS);
        expect(new PauseMenu(android).settings.rows).toEqual(PAUSE_SETTINGS_ROWS);
    });

    it('the vibration: left, right and Enter all switch it', () => {
        const s = new SettingsMenu(SETTINGS_ROWS);
        s.select('vibrate');
        expect(s.handle(press({ rightPressed: true }))).toEqual([{ kind: 'vibrate' }]);
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'vibrate' }]);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'vibrate' }]);
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('language');
    });

    it('the cross (M19 step 5b): left, right and Enter all switch it', () => {
        const s = new SettingsMenu(SETTINGS_ROWS);
        s.select('dpad');
        expect(s.handle(press({ rightPressed: true }))).toEqual([{ kind: 'dpad' }]);
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'dpad' }]);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'dpad' }]);
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('look');
    });

    it('the look: left and right step it either way, Enter on', () => {
        const s = new SettingsMenu(SETTINGS_ROWS);
        s.select('look');
        expect(s.handle(press({ rightPressed: true }))).toEqual([{ kind: 'look', dir: 1 }]);
        expect(s.handle(press({ leftPressed: true }))).toEqual([{ kind: 'look', dir: -1 }]);
        expect(s.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'look', dir: 1 }]);
    });

});

describe('the Settings list scrolls (M19: a phone has more rows than fit)', () => {
    const phone = () => { const m = new SettingsMenu(SETTINGS_ROWS); m.shown = 7; return m; };

    it('shows all rows when they fit: nothing to scroll', () => {
        const m = new SettingsMenu(settingsRows(PAUSE_SETTINGS_ROWS, NO_DEVICE_ROWS));
        m.shown = 7;
        expect(m.shown).toBe(7);
        expect(m.maxTop).toBe(0);
        expect(m.scrollBy(1)).toBe(false);
    });

    it('choosing a row out of view scrolls just enough to show it; wrapping round jumps to the other end', () => {
        const m = phone();
        expect(m.maxTop).toBe(SETTINGS_ROWS.length - 7);
        for (let i = 0; i < 6; i++) m.handle(press({ downPressed: true }));
        expect([m.row, m.top]).toEqual([6, 0]);
        m.handle(press({ downPressed: true }));
        expect([m.row, m.top]).toEqual([7, 1]);
        m.handle(press({ upPressed: true }));
        expect([m.row, m.top]).toEqual([6, 1]);                 // in view: no scroll
        m.reset();
        m.handle(press({ upPressed: true }));                   // from the first row round to "back"
        expect(m.item).toBe('back');
        expect(m.top).toBe(m.maxTop);
        m.handle(press({ downPressed: true }));
        expect([m.row, m.top]).toEqual([0, 0]);
    });

    it('scrolling keeps the chosen row in view and stops at the ends; select() scrolls to its row', () => {
        const m = phone();
        expect(m.scrollBy(-1)).toBe(false);
        expect(m.scrollBy(2)).toBe(true);
        expect([m.top, m.row]).toEqual([2, 2]);                 // the chosen row was pushed down into view
        expect(m.scrollBy(10)).toBe(true);
        expect(m.top).toBe(m.maxTop);
        m.select('music');
        expect(m.top).toBe(0);
        m.select('back');
        expect(m.top).toBe(m.maxTop);
        m.reset();
        expect([m.row, m.top]).toEqual([0, 0]);
    });
});
