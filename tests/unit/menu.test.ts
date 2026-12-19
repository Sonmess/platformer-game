import { describe, expect, it } from 'vitest';
import { MENU_ITEMS, NO_PAUSE_KEYS, PAUSE_ITEMS, PAUSE_SETTINGS_ROWS, PauseMenu, SettingsMenu, TitleMenu, type MenuKeys, type PauseKeys, SETTINGS_ROWS } from '../../src/core/menu';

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
        m.handle(press({ upPressed: true }));                   // About is the last item since 2026-12-18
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
        expect(s.item).toBe('clear');
        expect(s.handle(press({ rightPressed: true }))).toEqual([]);
        s.handle(press({ downPressed: true }));
        s.handle(press({ downPressed: true }));
        expect(s.item).toBe('music');
    });

    it('clearing the progress asks first, with No chosen; left picks Yes, confirm clears', () => {
        const s = new SettingsMenu();
        s.row = SETTINGS_ROWS.indexOf('clear');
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
        s.row = SETTINGS_ROWS.indexOf('clear');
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
        s.row = SETTINGS_ROWS.indexOf('back');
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

    it('Settings has the volumes, the touch controls, the language, the difficulty and Back (no clearing); Esc goes back to the menu', () => {
        const m = new PauseMenu();
        m.handle(key({ downPressed: true }));
        m.handle(key({ downPressed: true }));
        expect(m.handle(key({ confirmPressed: true }))).toEqual([{ kind: 'open', screen: 'settings' }]);
        expect(m.settings.rows).toEqual(PAUSE_SETTINGS_ROWS);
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
        expect(m.settings.item).toBe('back');
        expect(m.settings.rows).not.toContain('clear');
        m.handle(key({ downPressed: true }));
        expect(m.settings.item).toBe('music');                  // wraps over the pause's six rows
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
        expect(new SettingsMenu().rows).toEqual(SETTINGS_ROWS);
    });
});
