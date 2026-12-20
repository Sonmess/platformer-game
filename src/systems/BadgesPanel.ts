import Phaser from 'phaser';
import { ASSETS, BADGES, GAME, TITLE } from '../config/constants';
import { BADGE_IDS, badgeFor, type BadgeId } from '../core/badges';
import { EV, events } from '../core/events';
import { BADGE_PAGES, type BadgePage, type BadgesMenu, type MenuKeys } from '../core/menu';
import { SKIN_IDS, type SkinId } from '../core/skins';
import { badges } from './Badges';
import { menuStyle } from './MenuScreens';
import { chosenSkin, skinPreviewKey, wearable } from './skins';
import { onTap } from './tap';

/** What the Badges panel needs from its scene: whether its taps count now, and the menu fed the keys a tap stands for. */
export interface BadgesHost
{
    /** The Badges screen is open and taking input. */
    open (): boolean;
    tap (keys: Partial<MenuKeys>): void;
}

/** A badge's row: its medal, title and tap zone. */
interface BadgeRow { id: BadgeId; icon: Phaser.GameObjects.Image; title: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone }
/** A cat's row on the Rewards page: the little cat, its name, and worn / the badge it takes. */
interface SkinRow { skin: SkinId; cat: Phaser.GameObjects.Image; name: Phaser.GameObjects.Text; status: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone }

/** Where a page's list sits: its first row, the step between rows, the rows in view, the arrows' x, its left and right. */
function listOf (page: BadgePage): { firstY: number; step: number; shown: number; arrowX: number; left: number; right: number }
{
    const L = page === 'badges' ? TITLE.BADGES.LIST : TITLE.BADGES.REWARDS;
    return { firstY: L.FIRST_Y, step: L.STEP, shown: L.SHOWN, arrowX: L.ARROW_X, left: L.LEFT, right: L.RIGHT };
}

/**
 * The Badges screen (M18) on the title: the page names under the heading ("badges 3 / 8" and "rewards"; the open one
 * highlighted, a tap turns to it). Badges: the medals in one column on the left with their titles (earned ones in colour,
 * the others dark), the cat-head pointer at the chosen one; on the right its title, description and the cat it rewards.
 * Rewards: the cats, each a little cat in its colours with its name and under it worn / the badge that unlocks it (a
 * locked one is a dark shape). Enter or a tap on a cat wears it.
 */
export class BadgesPanel
{
    private readonly tabs: Record<BadgePage, Phaser.GameObjects.Text>;
    private readonly pages: Record<BadgePage, Phaser.GameObjects.GameObject[]> = { badges: [], rewards: [] };
    private readonly badgeRows: BadgeRow[] = [];
    private readonly skinRows: SkinRow[] = [];
    private readonly head: Phaser.GameObjects.Text;
    private readonly desc: Phaser.GameObjects.Text;
    private readonly reward: Phaser.GameObjects.Text;
    private readonly hint: Phaser.GameObjects.Text;
    private readonly pointer: Phaser.GameObjects.Image;
    private readonly up: Phaser.GameObjects.Triangle;
    private readonly down: Phaser.GameObjects.Triangle;
    /** A finger (or the mouse) dragging the list: where it went down and the list's top then. */
    private drag: { y: number; top: number } | null = null;
    private ms = 0;

    constructor (scene: Phaser.Scene, screen: Phaser.GameObjects.Container, private readonly menu: BadgesMenu, host: BadgesHost,
        private readonly touch: boolean)
    {
        const B = TITLE.BADGES, L = B.LIST, R = B.REWARDS, T = BADGES.TEXT;
        const add = <O extends Phaser.GameObjects.GameObject>(o: O, page?: BadgePage): O => {
            screen.add(o);
            if (page) this.pages[page].push(o);
            return o;
        };

        // The page names in a row, centred under the heading (the badges' one counts them: set in render()).
        const tabs = BADGE_PAGES.map(p => add(scene.add.text(0, B.TABS_Y, this.tabLabel(p), menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5)));
        this.tabs = Object.fromEntries(BADGE_PAGES.map((p, i) => [p, tabs[i]])) as Record<BadgePage, Phaser.GameObjects.Text>;
        this.placeTabs();
        BADGE_PAGES.forEach(p => onTap(scene, this.tabs[p], `badges-${p}`, () => {
            if (!host.open() || !menu.turnTo(p)) return;
            events.emit(EV.MENU_MOVE, {});
            this.render(0);
        }));

        // Badges: a column of medal + title (placed in render(): it scrolls); a tap chooses the row.
        BADGE_IDS.forEach((id, i) => {
            const x = L.ICON_X;
            const icon = add(scene.add.image(x, 0, ASSETS.BADGES.key, i), 'badges');
            const title = add(scene.add.text(x + L.TEXT_DX, 0, T.LIST[id].title, menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5), 'badges');
            const zone = add(scene.add.zone(x - ASSETS.BADGES.frameWidth / 2 + L.TAP_W / 2, 0, L.TAP_W, L.TAP_H), 'badges');
            this.badgeRows.push({ id, icon, title, zone });
            onTap(scene, zone, `badge-${id}`, () => {
                if (!host.open() || menu.item !== 'badges') return;
                if (menu.choose(i)) { events.emit(EV.MENU_MOVE, {}); this.render(0); }
            }, 0);
        });
        const D = B.DESC;
        const wrapped = { ...menuStyle(TITLE.LINE_SIZE), align: 'left', wordWrap: { width: D.RIGHT - D.LEFT - D.OUTLINE, useAdvancedWrap: true } };
        this.head = add(scene.add.text(D.LEFT, D.TOP, '', wrapped).setColor(TITLE.MENU.CHOSEN_COLOR), 'badges');
        this.desc = add(scene.add.text(D.LEFT, D.TOP, '', wrapped), 'badges');
        this.reward = add(scene.add.text(D.LEFT, D.TOP, '', wrapped).setColor(TITLE.MENU.CHOSEN_COLOR), 'badges');

        // Rewards: a row per cat; a tap chooses it and wears it.
        SKIN_IDS.forEach((skin, i) => {
            const cat = add(scene.add.image(R.CAT_X, 0, skinPreviewKey(skin)), 'rewards');
            const name = add(scene.add.text(R.NAME_X, 0, T.SKINS[skin], menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5), 'rewards');
            const status = add(scene.add.text(R.NAME_X, 0, '', menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5), 'rewards');
            const zone = add(scene.add.zone(GAME.WIDTH / 2, 0, R.TAP_W, R.TAP_H), 'rewards');
            this.skinRows.push({ skin, cat, name, status, zone });
            onTap(scene, zone, `skin-${skin}`, () => {
                if (!host.open() || menu.item !== 'rewards') return;
                menu.choose(i);
                host.tap({ confirmPressed: true });
            }, 0);
        });

        // The open list's scroll arrows (as About's; placed in render()), shown while there is more that way; a tap
        // scrolls a row.
        const A = TITLE.ABOUT.ARROW;
        this.up = add(scene.add.triangle(0, 0, 0, A.SIZE, A.SIZE, 0, 2 * A.SIZE, A.SIZE, A.COLOR));
        this.down = add(scene.add.triangle(0, 0, 0, 0, 2 * A.SIZE, 0, A.SIZE, A.SIZE, A.COLOR));
        const scroll = (rows: number) => {
            if (!host.open() || !menu.scrollBy(rows)) return;
            events.emit(EV.MENU_MOVE, {});
            this.render(this.ms);
        };
        onTap(scene, this.up, 'badges-up', () => scroll(-1), A.TAP_PAD);
        onTap(scene, this.down, 'badges-down', () => scroll(1), A.TAP_PAD);

        // Scrolling by a swipe (or a mouse drag) over the list, and by the mouse wheel.
        const inList = (p: Phaser.Input.Pointer) => {
            const l = listOf(menu.item);
            return p.x >= l.left && p.x <= l.right && p.y >= l.firstY - l.step / 2 && p.y <= l.firstY + (l.shown - 0.5) * l.step;
        };
        const input = scene.input;
        input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
            this.drag = host.open() && inList(p) && menu.maxTop > 0 ? { y: p.y, top: menu.top } : null;
        });
        input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
            if (!this.drag || !p.isDown || !host.open()) return;
            if (menu.scrollBy(this.drag.top + Math.round((this.drag.y - p.y) / listOf(menu.item).step) - menu.top)) this.render(this.ms);
        });
        input.on(Phaser.Input.Events.POINTER_UP, () => { this.drag = null; });
        input.on(Phaser.Input.Events.POINTER_WHEEL, (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
            if (dy !== 0 && inList(p)) scroll(Math.sign(dy));
        });

        this.hint = add(scene.add.text(TITLE.ABOUT.BODY.LEFT, B.FOOTER_Y, '', menuStyle(TITLE.LINE_SIZE)).setOrigin(0, 0.5));
        this.pointer = add(scene.add.image(0, 0, ASSETS.CAT.head.key).setOrigin(1, 0.5));
    }

    private tabLabel (page: BadgePage): string
    {
        return page === 'badges' ? BADGES.TEXT.heading(badges.earned.length, BADGE_IDS.length) : BADGES.TEXT.PAGES.rewards;
    }

    private placeTabs (): void
    {
        const tabs = BADGE_PAGES.map(p => this.tabs[p]);
        const width = tabs.reduce((w, t) => w + t.width, 0) + TITLE.BADGES.TAB_GAP * (tabs.length - 1);
        let x = (GAME.WIDTH - width) / 2;
        for (const t of tabs) { t.setX(x); x += t.width + TITLE.BADGES.TAB_GAP; }
    }

    /** The texts of the open page now shown (top to bottom, left to right), for the test API. */
    get shownLines (): string[]
    {
        return this.pages[this.menu.item]
            .filter((o): o is Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Text && o.visible && o.text !== '')
            .sort((a, b) => a.y - b.y || a.x - b.x)
            .map(t => t.text);
    }

    /** The panel as it stands at `ms` (the scene's shown time; the pointer blinks): the open page and its chosen row. */
    render (ms: number): void
    {
        this.ms = ms;
        const B = TITLE.BADGES, M = TITLE.MENU, T = BADGES.TEXT, menu = this.menu, page = menu.item;
        this.tabs.badges.setText(this.tabLabel('badges'));
        this.placeTabs();
        for (const p of BADGE_PAGES) {
            const on = p === page;
            this.tabs[p].setColor(on ? M.CHOSEN_COLOR : M.COLOR).setAlpha(on ? 1 : M.DIM_ALPHA);
            for (const o of this.pages[p]) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(on);
        }
        let at: Phaser.GameObjects.Components.Transform & { x: number; y: number };
        if (page === 'badges') {
            const L = B.LIST;
            this.badgeRows.forEach(({ id, icon, title, zone }, i) => {
                const slot = i - menu.top, inView = slot >= 0 && slot < menu.shown, y = L.FIRST_Y + slot * L.STEP;
                for (const o of [icon, title, zone]) o.setY(y).setVisible(inView);
                const got = badges.has(id), chosen = i === menu.row;
                if (got) icon.clearTint().setAlpha(1); else icon.setTint(B.LOCKED_TINT).setAlpha(B.LOCKED_ALPHA);
                title.setColor(chosen ? M.CHOSEN_COLOR : M.COLOR).setAlpha(got || chosen ? 1 : B.LOCKED_ALPHA);
            });
            const row = this.badgeRows[menu.row], D = B.DESC;
            this.head.setText(T.LIST[row.id].title);
            this.desc.setText(T.LIST[row.id].text).setY(this.head.y + this.head.height + D.GAP);
            const skin = BADGES.REWARD[row.id];
            this.reward.setText(skin ? T.reward(T.SKINS[skin]) : '').setY(this.desc.y + this.desc.height + D.GAP);
            at = row.icon;
            this.pointer.setPosition(at.x - ASSETS.BADGES.frameWidth / 2 - 2, at.y);
            this.hint.setText(this.touch ? T.HINT_TOUCH : T.HINT);
        } else {
            const open = wearable(), worn = chosenSkin();
            const R = B.REWARDS;
            this.skinRows.forEach(({ skin, cat, name, status, zone }, i) => {
                const slot = i - menu.top, inView = slot >= 0 && slot < menu.shown, y = R.FIRST_Y + slot * R.STEP;
                cat.setY(y); zone.setY(y); name.setY(y + R.NAME_DY); status.setY(y + R.STATUS_DY);
                for (const o of [cat, name, status, zone]) o.setVisible(inView);
                const unlocked = open.includes(skin), chosen = i === menu.row;
                if (unlocked) cat.clearTint().setTintMode(Phaser.TintModes.MULTIPLY); else cat.setTint(B.REWARDS.LOCKED_TINT).setTintMode(Phaser.TintModes.FILL);
                name.setColor(chosen ? M.CHOSEN_COLOR : M.COLOR).setAlpha(unlocked || chosen ? 1 : B.LOCKED_ALPHA);
                const badge = badgeFor(skin, BADGES.REWARD);
                status.setText(skin === worn ? T.WORN : !unlocked && badge ? T.lockedSkin(T.LIST[badge].title) : '')
                    .setColor(skin === worn ? M.CHOSEN_COLOR : M.COLOR).setAlpha(skin === worn ? 1 : B.LOCKED_ALPHA);
            });
            at = this.skinRows[menu.row].cat;
            this.pointer.setPosition(at.x - ASSETS.CAT.frameWidth / 2 - 2, at.y);
            this.hint.setText(this.touch ? T.HINT_REWARDS_TOUCH : T.HINT_REWARDS);
        }
        const l = listOf(page);
        this.up.setPosition(l.arrowX, l.firstY).setVisible(menu.top > 0);
        this.down.setPosition(l.arrowX, l.firstY + (l.shown - 1) * l.step).setVisible(menu.top < menu.maxTop);
        this.pointer.setVisible(Math.floor(ms / TITLE.PROMPT_BLINK_MS) % 2 === 0);
    }
}
