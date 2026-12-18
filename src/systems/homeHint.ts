import Phaser from 'phaser';
import { HOME_HINT } from '../config/constants';
import { browserStore } from '../core/progress';
import { homeHintKind, type HomeHintEnv, type HomeHintKind } from '../core/homeHint';
import { touchScreen } from './tap';

/**
 * Full screen on a phone: a card over the title, once the title has shown for a moment (pure choice in
 * src/core/homeHint.ts).
 * - iPhone (2026-12-13): no iPhone browser can put a page full screen (the title's first tap asks for it in vain there),
 *   only a game added to the home screen runs without the browser's bars. The card says how (Share → Add to Home Screen);
 *   "Rozumiem" (or Enter / Esc / space) closes it.
 * - Android (2026-12-18): Chrome, Edge and Samsung Internet say when the game can be installed (`beforeinstallprompt`);
 *   the game keeps that event (so the browser shows no bar of its own) and its card's "Inštalovať" (or Enter) opens the
 *   browser's install dialog; "Teraz nie" (or Esc) closes it. The event may come late (the browser first waits for the
 *   player to use the page a while): the card then comes on the next visit to the title.
 * Either card, once closed, is gone for good (remembered under its own key). Plain HTML inside `#app` (the visible area,
 * see viewport.ts), like the "turn your phone" overlay; while it shows, its taps and keys never reach the game, so the
 * title behind it does not move.
 */
let card: HTMLDivElement | null = null;
let cardKind: HomeHintKind | null = null;
let shownThisVisit = false;
/** Something changed since the last look (the title came, the install offer arrived): decide again. */
let recheck = true;

/** The browser's install offer (not in the DOM's types). */
interface InstallPrompt extends Event
{
    prompt (): Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let installPrompt: InstallPrompt | null = null;

const dismissed = (): boolean =>
{
    try {
        return browserStore()?.getItem(HOME_HINT.STORAGE_KEY) === '1';
    } catch {
        return false;
    }
};

/** The page's facts for the decision. */
function environment (): HomeHintEnv
{
    const nav = navigator as Navigator & { standalone?: boolean };
    return {
        userAgent: nav.userAgent,
        standalone: nav.standalone,
        displayModeApp: window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches ?? false,
        dismissed: dismissed(),
        touchScreen: touchScreen(),
        installReady: installPrompt !== null
    };
}

/** Which card is on screen, if any (for specs and the test API). */
export const homeHintShown = (): HomeHintKind | null => card ? cardKind : null;

/** Takes the card away; `remember` = never again (a closed card, an install answered). */
function close (remember: boolean): void
{
    if (!card) return;
    card.remove();
    card = null;
    cardKind = null;
    window.removeEventListener('keydown', onKey, true);
    if (!remember) return;
    try {
        browserStore()?.setItem(HOME_HINT.STORAGE_KEY, '1');
    } catch {
        // Blocked storage: it comes back on the next visit.
    }
}

/** "Inštalovať": the browser's own dialog (allowed from a tap or a key); whatever the answer, the card has done its job. */
function install (): void
{
    const offer = installPrompt;
    installPrompt = null;               // the browser lets an offer be used once
    close(true);
    if (!offer) return;
    offer.prompt().catch(() => { /* refused (no user gesture, already shown): the menu still has "Install" */ });
}

/** While the card shows, keys are its own (captured before Phaser): Enter = the main button, Esc = close. */
function onKey (e: KeyboardEvent): void
{
    e.stopPropagation();
    e.preventDefault();
    if (cardKind === 'install') {
        if (e.key === 'Enter') install();
        else if (e.key === 'Escape') close(true);
    } else if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') close(true);
}

/** The share icon, as iOS draws it: a box open at the top with an arrow up out of it. */
function shareIcon (): string
{
    const s = HOME_HINT.SHARE_ICON_PX, c = HOME_HINT.TITLE_COLOR;
    return `<svg width="${s}" height="${s}" viewBox="0 0 20 20" aria-hidden="true" style="vertical-align: -3px; margin-left: 6px">
        <path d="M7 7H4v11h12V7h-3" fill="none" stroke="${c}" stroke-width="1.8"/>
        <path d="M10 13V2M6.5 5.5 10 2l3.5 3.5" fill="none" stroke="${c}" stroke-width="1.8"/></svg>`;
}

/** A button on the card: `main` = filled, otherwise outlined. */
function button (name: string, label: string, main: boolean): string
{
    const H = HOME_HINT;
    const look = main ? `color: ${H.CARD}; background: ${H.TITLE_COLOR}; border: 2px solid ${H.TITLE_COLOR};`
        : `color: ${H.TITLE_COLOR}; background: transparent; border: 2px solid ${H.TITLE_COLOR};`;
    return `<button type="button" data-name="${name}" style="font: inherit; font-size: ${H.TITLE_PX}px; ${look}
        border-radius: 4px; padding: 2px 20px; margin: 0 6px; cursor: pointer">${label}</button>`;
}

/** What the card says. */
function content (kind: HomeHintKind): { title: string; body: string }
{
    const T = HOME_HINT.TEXT;
    if (kind === 'install') {
        return { title: T.installTitle, body: `
            <p style="margin: 0 0 10px; text-align: center">${T.installBody}</p>
            <div style="text-align: center">${button('install', T.installButton, true)}${button('later', T.installLater, false)}</div>` };
    }
    return { title: T.title, body: `
        <p style="margin: 0 0 4px">${T.intro}</p>
        <p style="margin: 0">${T.share}${shareIcon()}</p>
        <p style="margin: 0 0 2px 18px; color: ${HOME_HINT.DIM_COLOR}">${T.shareMore}</p>
        <p style="margin: 0">${T.add}</p>
        <p style="margin: 0 0 6px">${T.open}</p>
        <p style="margin: 0 0 8px; color: ${HOME_HINT.DIM_COLOR}">${T.note}</p>
        <div style="text-align: center">${button('ok', T.button, true)}</div>` };
}

function show (kind: HomeHintKind): void
{
    const app = document.getElementById('app');
    if (!app || card) return;
    const H = HOME_HINT, { title, body } = content(kind);
    card = document.createElement('div');
    cardKind = kind;
    card.id = H.ELEMENT_ID;
    card.dataset.kind = kind;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', title);
    Object.assign(card.style, {
        position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: H.SCRIM, zIndex: '5', fontFamily: H.FONT, padding: '8px', boxSizing: 'border-box'
    });
    card.innerHTML = `
        <div class="box" style="background: ${H.CARD}; border: 2px solid ${H.BORDER}; border-radius: 6px; padding: 10px 16px 12px;
            max-width: ${H.MAX_WIDTH_PX}px; max-height: 100%; overflow: auto; box-sizing: border-box; color: ${H.COLOR};
            font-size: ${H.FONT_PX}px; line-height: 1.3; text-align: left">
            <p class="title" style="margin: 0 0 6px; color: ${H.TITLE_COLOR}; font-size: ${H.TITLE_PX}px; text-align: center">${title}</p>
            ${body}
        </div>`;
    // Taps and clicks on the card stay here: Phaser listens on the window too and would see them on the title behind.
    for (const type of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click']) {
        card.addEventListener(type, e => e.stopPropagation());
    }
    const actions: Record<string, () => void> = { ok: () => close(true), later: () => close(true), install };
    card.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
        const act = actions[b.dataset.name ?? ''];
        b.addEventListener('click', act);
        b.addEventListener('touchend', e => { e.preventDefault(); act(); });     // no 300 ms wait, no ghost click
    });
    window.addEventListener('keydown', onKey, true);
    app.appendChild(card);
}

/** Watches for the title and the browser's install offer (call once, at start). */
export function installHomeHint (game: Phaser.Game): void
{
    // Kept only when the card may use it; otherwise the browser is left to offer the install in its own way.
    window.addEventListener('beforeinstallprompt', e => {
        if (dismissed() || !touchScreen()) return;
        e.preventDefault();
        installPrompt = e as InstallPrompt;
        recheck = true;
    });
    window.addEventListener('appinstalled', () => {
        installPrompt = null;
        if (cardKind === 'install') close(true);
    });

    let titleMs = 0;
    const step = (_time: number, delta: number) => {
        if (shownThisVisit) return;
        if (!game.scene.isActive('Title')) {
            titleMs = 0;
            recheck = true;
            return;
        }
        titleMs += delta;
        if (titleMs < HOME_HINT.SHOW_AFTER_MS || !recheck) return;
        recheck = false;
        const kind = homeHintKind(environment());
        if (kind) {
            shownThisVisit = true;
            show(kind);
        }
    };
    game.events.on(Phaser.Core.Events.STEP, step);
}
