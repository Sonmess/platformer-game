import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ABOUT_PAGES, AboutMenu, MENU_ITEMS, TitleMenu, type MenuKeys } from '../../src/core/menu';
import { CHANGELOG, GAME_VERSION } from '../../src/config/changelog';

// The About screen (2026-12-18): its pages and links (pure logic), and the changelog it shows.

const NONE: MenuKeys = { upPressed: false, downPressed: false, leftPressed: false, rightPressed: false, confirmPressed: false, backPressed: false };
const press = (k: Partial<MenuKeys>): MenuKeys => ({ ...NONE, ...k });

describe('the About screen', () => {
    it('is the main menu\'s last item; confirm opens it on the first page, back returns to the menu on About', () => {
        expect(MENU_ITEMS).toEqual(['play', 'controls', 'settings', 'badges', 'about']);       // Badges before it (M18)
        const m = new TitleMenu(new AboutMenu(4, 50));
        m.handle(press({ upPressed: true }));                   // wraps from Play to the last item
        expect(m.item).toBe('about');
        expect(m.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'open', screen: 'about' }]);
        expect(m.screen).toBe('about');
        expect(m.about.item).toBe('author');
        expect(m.handle(press({ downPressed: true }))).toEqual([]);     // the menu does not move behind the screen
        expect(m.handle(press({ backPressed: true }))).toEqual([{ kind: 'close' }]);
        expect(m).toMatchObject({ screen: 'menu', item: 'about' });
    });

    it('left and right turn the pages in order, wrapping around', () => {
        expect(ABOUT_PAGES).toEqual(['author', 'contact', 'making', 'changes']);
        const a = new AboutMenu(4, 50);
        const seen = [a.item];
        for (let i = 0; i < 4; i++) {
            expect(a.handle(press({ rightPressed: true }))).toEqual([{ kind: 'page' }]);
            seen.push(a.item);
        }
        expect(seen).toEqual(['author', 'contact', 'making', 'changes', 'author']);
        a.handle(press({ leftPressed: true }));
        expect(a.item).toBe('changes');
        expect(a.handle(press({ leftPressed: true, rightPressed: true }))).toEqual([]);
    });

    it('on the Contact page up and down choose a link (wrapping) and confirm opens it', () => {
        const a = new AboutMenu(4, 50);
        expect(a.handle(press({ confirmPressed: true }))).toEqual([]);      // the author page has no links
        a.handle(press({ rightPressed: true }));
        expect(a.item).toBe('contact');
        expect(a.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'link', index: 0 }]);
        expect(a.handle(press({ downPressed: true }))).toEqual([{ kind: 'move' }]);
        expect(a.link).toBe(1);
        a.handle(press({ upPressed: true }));
        a.handle(press({ upPressed: true }));
        expect(a.link).toBe(3);
        expect(a.handle(press({ confirmPressed: true }))).toEqual([{ kind: 'link', index: 3 }]);
    });

    it('up and down scroll a long page by a step, within its range; each page keeps its scroll', () => {
        const a = new AboutMenu(4, 50);
        a.setMaxScroll('making', 120);
        a.handle(press({ rightPressed: true }));
        a.handle(press({ rightPressed: true }));
        expect(a.item).toBe('making');
        expect(a.handle(press({ upPressed: true }))).toEqual([]);           // already at the top
        expect(a.handle(press({ downPressed: true }))).toEqual([{ kind: 'scroll' }]);
        expect(a.scroll).toBe(50);
        a.handle(press({ downPressed: true }));
        a.handle(press({ downPressed: true }));
        expect(a.scroll).toBe(120);                                          // stops at the end
        expect(a.handle(press({ downPressed: true }))).toEqual([]);
        a.handle(press({ rightPressed: true }));
        expect(a.scroll).toBe(0);                                            // the changelog has its own
        a.handle(press({ leftPressed: true }));
        expect(a.scroll).toBe(120);
        a.setMaxScroll('making', 30);                                        // a shorter layout (another language)
        expect(a.scroll).toBe(30);
        expect(a.scrollBy(-1000)).toBe(true);
        expect(a.scroll).toBe(0);
    });

    it('a page that fits does not scroll; a tap turns to a page; opening again starts over', () => {
        const m = new TitleMenu(new AboutMenu(4, 50));
        const a = m.about;
        expect(a.handle(press({ downPressed: true }))).toEqual([]);
        expect(a.turnTo('changes')).toBe(true);
        expect(a.turnTo('changes')).toBe(false);
        a.setMaxScroll('changes', 500);
        a.scrollBy(200);
        a.turnTo('contact');
        a.handle(press({ downPressed: true }));
        m.selected = MENU_ITEMS.indexOf('about');
        m.screen = 'menu';
        m.handle(press({ confirmPressed: true }));
        expect({ page: a.item, link: a.link }).toEqual({ page: 'author', link: 0 });
        a.turnTo('changes');
        expect(a.scroll).toBe(0);
    });
});

describe('the changelog', () => {
    it('is newest first, with major.minor.patch versions that only go up, and dates that never go forward', () => {
        const parse = (v: string) => v.split('.').map(Number);
        for (const e of CHANGELOG) {
            expect(e.version).toMatch(/^\d+\.\d+\.\d+$/);
            expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        }
        for (let i = 1; i < CHANGELOG.length; i++) {
            const [a, b] = [parse(CHANGELOG[i - 1].version), parse(CHANGELOG[i].version)];
            const newer = a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
            expect(newer, `${CHANGELOG[i - 1].version} after ${CHANGELOG[i].version}`).toBeGreaterThan(0);
            expect(CHANGELOG[i - 1].date >= CHANGELOG[i].date).toBe(true);
        }
    });

    it('has every entry in both languages, line for line', () => {
        for (const e of CHANGELOG) {
            expect(e.sk.length, e.version).toBeGreaterThan(0);
            expect(e.en.length, e.version).toBe(e.sk.length);
        }
    });

    it('its newest entry is the game\'s version, and package.json says the same', () => {
        expect(GAME_VERSION).toBe(CHANGELOG[0].version);
        const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
        expect(pkg.version).toBe(GAME_VERSION);
    });
});
