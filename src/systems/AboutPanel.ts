import Phaser from 'phaser';
import { ASSETS, GAME, TITLE } from '../config/constants';
import { CHANGELOG, GAME_VERSION } from '../config/changelog';
import { EV, events } from '../core/events';
import { ABOUT_PAGES, type AboutMenu, type AboutPage, type MenuKeys } from '../core/menu';
import { playerSettings } from '../core/settings';
import { menuStyle } from './MenuScreens';
import { onTap } from './tap';

/** What the About panel needs from its scene: whether its taps count now, and the menu fed the keys a tap stands for. */
export interface AboutHost
{
    /** The About screen is open and taking input. */
    open (): boolean;
    tap (keys: Partial<MenuKeys>): void;
}

/** One line of a page's text: where it sits when the page is not scrolled (its top, game px). */
interface Line { text: Phaser.GameObjects.Text; y: number }

/** What a page's text is made of: paragraphs, subheadings and changelog bullets. */
type Block = { kind: 'text' | 'head'; text: string } | { kind: 'bullet'; text: string };

/** Opens `url` in a new tab (or, from the installed app, in the browser). Call it from a key or tap handler: a popup
 *  outside a user gesture is blocked. */
export function openLink (url: string): void
{
    window.open(url, '_blank', 'noopener,noreferrer');
}

/** A link's address as shown: without the scheme and "www.". */
const shownUrl = (url: string): string => url.replace(/^https?:\/\/(www\.)?/, '');

/**
 * The About screen (2026-12-18) on the title: the four page names under the heading (the open one highlighted, a tap
 * turns to it), the open page's body, and a footer with the hint and the game's version. Author: the photo frame (Luna's
 * photo once `TITLE.ABOUT.PHOTO.URL` is set, else a placeholder) and the text beside it. Contact: the links with the cat
 * head pointer at the chosen one; a tap or Enter opens it. How it was made and Changes: text that scrolls when longer
 * than the view (keys, the arrows, a swipe, the mouse wheel); lines not wholly in the view are hidden.
 */
export class AboutPanel
{
    private readonly tabs: Record<AboutPage, Phaser.GameObjects.Text>;
    private readonly pages: Record<AboutPage, Phaser.GameObjects.GameObject[]>;
    private readonly lines: Partial<Record<AboutPage, Line[]>> = {};
    private readonly links: { label: Phaser.GameObjects.Text; url: Phaser.GameObjects.Text }[] = [];
    private readonly up: Phaser.GameObjects.Triangle;
    private readonly down: Phaser.GameObjects.Triangle;
    private readonly hint: Phaser.GameObjects.Text;
    private readonly pointer: Phaser.GameObjects.Image;
    /** A finger (or the mouse) dragging the page: where it went down and the scroll then. */
    private drag: { y: number; scroll: number } | null = null;
    private ms = 0;

    constructor (private readonly scene: Phaser.Scene, private readonly screen: Phaser.GameObjects.Container,
        private readonly menu: AboutMenu, private readonly host: AboutHost, private readonly touch: boolean)
    {
        const A = TITLE.ABOUT, T = TITLE.TEXT.ABOUT, M = TITLE.MENU, B = A.BODY;
        const add = <O extends Phaser.GameObjects.GameObject>(o: O): O => { screen.add(o); return o; };

        // The page names in a row, centred under the heading.
        const tabs = ABOUT_PAGES.map(p => add(scene.add.text(0, A.TABS_Y, T.PAGES[p], menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5)));
        const width = tabs.reduce((w, t) => w + t.width, 0) + A.TAB_GAP * (tabs.length - 1);
        let x = (GAME.WIDTH - width) / 2;
        for (const t of tabs) { t.setX(x); x += t.width + A.TAB_GAP; }
        this.tabs = Object.fromEntries(ABOUT_PAGES.map((p, i) => [p, tabs[i]])) as Record<AboutPage, Phaser.GameObjects.Text>;
        ABOUT_PAGES.forEach(p => onTap(scene, this.tabs[p], `about-${p}`, () => {
            if (!host.open() || !menu.turnTo(p)) return;
            events.emit(EV.MENU_MOVE, {});
            this.render(this.ms);
        }));

        const language = playerSettings.language;
        const photo = this.photo();
        this.pages = {
            author: [...photo, ...this.layout('author', T.AUTHOR.map(block), A.PHOTO.X + A.PHOTO.W + A.PHOTO.GAP)],
            contact: this.contact(),
            making: this.layout('making', T.MAKING.map(block), B.LEFT),
            changes: this.layout('changes', CHANGELOG.flatMap(e => [
                { kind: 'head', text: T.entry(e.version, e.date) } as Block,
                ...e[language].map(text => ({ kind: 'bullet', text }) as Block)
            ]), B.LEFT)
        };

        // The scroll arrows at the body's right edge, shown while there is more that way; a tap scrolls a step.
        const R = A.ARROW, ax = B.RIGHT + R.DX;
        this.up = add(scene.add.triangle(ax, B.TOP + R.INSET, 0, R.SIZE, R.SIZE, 0, 2 * R.SIZE, R.SIZE, A.ARROW.COLOR));
        this.down = add(scene.add.triangle(ax, B.BOTTOM - R.INSET, 0, 0, 2 * R.SIZE, 0, R.SIZE, R.SIZE, A.ARROW.COLOR));
        const scrollTap = (dir: 1 | -1) => () => { if (host.open() && menu.scrollBy(dir * menu.step)) this.render(this.ms); };
        onTap(scene, this.up, 'scroll-up', scrollTap(-1), R.TAP_PAD);
        onTap(scene, this.down, 'scroll-down', scrollTap(1), R.TAP_PAD);

        // The footer: the hint on the left, the version on the right.
        this.hint = add(scene.add.text(B.LEFT, A.FOOTER_Y, '', menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5));
        add(scene.add.text(GAME.WIDTH / 2 + TITLE.SCREEN.WIDTH / 2 - TITLE.SCREEN.BACK_INSET, A.FOOTER_Y, T.version(GAME_VERSION), menuStyle(TITLE.LINE_SIZE))
            .setOrigin(1, 0.5).setAlpha(M.DIM_ALPHA));

        this.pointer = add(scene.add.image(0, 0, ASSETS.CAT.head.key).setOrigin(1, 0.5));

        // Scrolling by a swipe (or a mouse drag) over the body, and by the mouse wheel.
        const input = scene.input;
        input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
            const inBody = p.x >= B.LEFT && p.x <= B.RIGHT + R.DX && p.y >= B.TOP && p.y <= B.BOTTOM;
            this.drag = host.open() && inBody && menu.maxScroll > 0 ? { y: p.y, scroll: menu.scroll } : null;
        });
        input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
            if (!this.drag || !p.isDown || !host.open()) return;
            if (menu.scrollBy(this.drag.scroll + (this.drag.y - p.y) - menu.scroll)) this.render(this.ms);
        });
        input.on(Phaser.Input.Events.POINTER_UP, () => { this.drag = null; });
        input.on(Phaser.Input.Events.POINTER_WHEEL, (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
            if (host.open() && dy !== 0 && menu.scrollBy(Math.sign(dy) * menu.step)) this.render(this.ms);
        });
    }

    /** The author's photo: Luna's picture fitted in the frame once it is loaded, else an empty frame with her name. */
    private photo (): Phaser.GameObjects.GameObject[]
    {
        const P = TITLE.ABOUT.PHOTO, s = this.scene, cx = P.X + P.W / 2, cy = P.Y + P.H / 2;
        const frame = s.add.rectangle(cx, cy, P.W, P.H, P.FILL, P.FILL_ALPHA).setStrokeStyle(P.EDGE_WIDTH, P.EDGE);
        const out: Phaser.GameObjects.GameObject[] = [frame];
        if (P.URL && s.textures.exists(P.KEY)) {
            const img = s.add.image(cx, cy, P.KEY);
            img.setScale(Math.min((P.W - 2 * P.EDGE_WIDTH) / img.width, (P.H - 2 * P.EDGE_WIDTH) / img.height));
            out.push(img);
        } else {
            out.push(s.add.image(cx, cy - P.LABEL_DY, ASSETS.CAT.head.key).setScale(P.HEAD_SCALE),
                s.add.text(cx, cy + P.LABEL_DY, TITLE.TEXT.ABOUT.PHOTO_LABEL, menuStyle(TITLE.LINE_SIZE)).setOrigin(0.5).setAlpha(TITLE.MENU.DIM_ALPHA));
        }
        for (const o of out) this.screen.add(o);
        return out;
    }

    /** The Contact page: a line above, then each link's name and, under it, its address; a tap opens it. */
    private contact (): Phaser.GameObjects.GameObject[]
    {
        const A = TITLE.ABOUT, C = A.CONTACT, s = this.scene, out: Phaser.GameObjects.GameObject[] = [];
        const add = <O extends Phaser.GameObjects.GameObject>(o: O): O => { this.screen.add(o); out.push(o); return o; };
        add(s.add.text(A.BODY.LEFT, C.INTRO_Y, TITLE.TEXT.ABOUT.CONTACT_INTRO, menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5));
        A.LINKS.forEach((link, i) => {
            const y = C.FIRST_Y + i * C.STEP;
            const label = add(s.add.text(C.LABEL_X, y, TITLE.TEXT.ABOUT.LINKS[link.id], menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5));
            const url = add(s.add.text(C.LABEL_X, y + C.URL_DY, shownUrl(link.url), menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5));
            this.links.push({ label, url });
            // The whole row (name and address) is one tap target.
            const zone = add(s.add.zone(C.LABEL_X + C.TAP_W / 2, y + C.URL_DY / 2, C.TAP_W, C.URL_DY + C.TAP_H));
            onTap(this.scene, zone, `link-${link.id}`, () => {
                if (!this.host.open() || this.menu.item !== 'contact') return;
                if (this.menu.link !== i) { this.menu.link = i; this.render(this.ms); }
                this.host.tap({ confirmPressed: true });
            }, 0);
        });
        return out;
    }

    /**
     * A page's text, `blocks` laid out from `left` to the body's right edge: each paragraph wrapped into lines (one text
     * each, so the view can hide what is not wholly in it), subheadings and changelog headings highlighted, bullets
     * hanging. Tells the menu how far the page can scroll.
     */
    private layout (page: AboutPage, blocks: readonly Block[], left: number): Phaser.GameObjects.GameObject[]
    {
        const A = TITLE.ABOUT, B = A.BODY, s = this.scene, lines: Line[] = [];
        let y = B.TOP;
        blocks.forEach((b, i) => {
            if (i > 0) y += b.kind === 'head' ? A.HEAD_GAP : b.kind === 'bullet' ? 0 : A.PARA_GAP;
            const indent = b.kind === 'bullet' ? A.BULLET_INDENT : 0;
            const wrapper = s.add.text(0, 0, '', { ...menuStyle(TITLE.LINE_SIZE), wordWrap: { width: B.RIGHT - left - indent, useAdvancedWrap: true } });
            const wrapped = wrapper.getWrappedText(b.text);
            wrapper.destroy();
            wrapped.forEach((text, j) => {
                const line = s.add.text(left + indent, y, text, menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0);
                if (b.kind === 'head') line.setColor(TITLE.MENU.CHOSEN_COLOR);
                this.screen.add(line);
                lines.push({ text: line, y });
                if (b.kind === 'bullet' && j === 0) {
                    const dot = s.add.text(left, y, A.BULLET, menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0);
                    this.screen.add(dot);
                    lines.push({ text: dot, y });
                }
                y += A.LINE_H;
            });
        });
        this.lines[page] = lines;
        this.menu.setMaxScroll(page, y - B.TOP - (B.BOTTOM - B.TOP));
        return lines.map(l => l.text);
    }

    /** The texts of the open page now in view (top to bottom), for the test API. */
    get shownLines (): string[]
    {
        return this.pages[this.menu.item]
            .filter((o): o is Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Text && o.visible && o.text !== TITLE.ABOUT.BULLET)
            .sort((a, b) => a.y - b.y || a.x - b.x)
            .map(t => t.text);
    }

    /** The panel as it stands at `ms` (the scene's shown time): the open page, its scroll, the chosen link. */
    render (ms: number): void
    {
        this.ms = ms;
        const A = TITLE.ABOUT, B = A.BODY, M = TITLE.MENU, T = TITLE.TEXT.ABOUT, menu = this.menu, page = menu.item;
        for (const p of ABOUT_PAGES) {
            const on = p === page;
            this.tabs[p].setColor(on ? M.CHOSEN_COLOR : M.COLOR).setAlpha(on ? 1 : M.DIM_ALPHA);
            for (const o of this.pages[p]) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(on);
        }
        const lines = this.lines[page];
        if (lines) for (const l of lines) {
            const y = l.y - menu.scroll;
            l.text.setY(y).setVisible(y >= B.TOP - 0.5 && y + A.LINE_H <= B.BOTTOM + 0.5);
        }
        this.up.setVisible(menu.scroll > 0);
        this.down.setVisible(menu.scroll < menu.maxScroll);
        this.links.forEach(({ label, url }, i) => {
            const chosen = i === menu.link;
            label.setColor(chosen ? M.CHOSEN_COLOR : M.COLOR).setAlpha(chosen ? 1 : M.DIM_ALPHA);
            url.setAlpha(chosen ? 1 : M.DIM_ALPHA);
        });
        const link = this.links[menu.link];
        this.pointer.setVisible(page === 'contact' && !!link && Math.floor(ms / TITLE.PROMPT_BLINK_MS) % 2 === 0);
        if (link) this.pointer.setPosition(link.label.x - M.POINTER_GAP, link.label.y);
        const scrolls = menu.maxScroll > 0;
        this.hint.setText(page === 'contact' ? (this.touch ? T.HINT_LINKS_TOUCH : T.HINT_LINKS)
            : scrolls ? (this.touch ? T.HINT_SCROLL_TOUCH : T.HINT_SCROLL)
            : (this.touch ? T.HINT_TOUCH : T.HINT));
    }
}

/** A paragraph of a page's text: "## " makes it a subheading. */
const block = (text: string): Block => text.startsWith('## ') ? { kind: 'head', text: text.slice(3) } : { kind: 'text', text };
