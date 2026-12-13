import Phaser from 'phaser';
import { HOME_HINT } from '../config/constants';
import { browserStore } from '../core/progress';
import { shouldShowHomeHint, type HomeHintEnv } from '../core/homeHint';

/**
 * Full screen on an iPhone (2026-12-13): no iPhone browser can put a page full screen (the title's first tap asks for it
 * in vain there), only a game added to the home screen runs without the browser's bars. So an iPhone player in the
 * browser gets a card over the title saying how (Share → Add to Home Screen), once the title has shown for a moment.
 * "Rozumiem" (or Enter / Esc / space) closes it for good: remembered under its own key. Plain HTML inside `#app` (the
 * visible area, see viewport.ts), like the "turn your phone" overlay; while it shows, its taps and keys never reach the
 * game, so the title behind it does not move.
 */
let card: HTMLDivElement | null = null;
let shownThisVisit = false;

/** The page's facts for the decision (pure logic in src/core/homeHint.ts). */
function environment (): HomeHintEnv
{
    const nav = navigator as Navigator & { standalone?: boolean };
    let dismissed = false;
    try {
        dismissed = browserStore()?.getItem(HOME_HINT.STORAGE_KEY) === '1';
    } catch {
        dismissed = false;
    }
    return {
        userAgent: nav.userAgent,
        standalone: nav.standalone,
        displayModeApp: window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches ?? false,
        dismissed
    };
}

/** Is the card on screen (for specs and the test API)? */
export const homeHintShown = (): boolean => card !== null;

function dismiss (): void
{
    if (!card) return;
    card.remove();
    card = null;
    window.removeEventListener('keydown', onKey, true);
    try {
        browserStore()?.setItem(HOME_HINT.STORAGE_KEY, '1');
    } catch {
        // Blocked storage: it comes back on the next visit.
    }
}

/** While the card shows, keys are its own: Enter / Esc / space close it, none reaches the game (captured before Phaser). */
function onKey (e: KeyboardEvent): void
{
    e.stopPropagation();
    e.preventDefault();
    if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') dismiss();
}

/** The share icon, as iOS draws it: a box open at the top with an arrow up out of it. */
function shareIcon (): string
{
    const s = HOME_HINT.SHARE_ICON_PX, c = HOME_HINT.TITLE_COLOR;
    return `<svg width="${s}" height="${s}" viewBox="0 0 20 20" aria-hidden="true" style="vertical-align: -3px; margin-left: 6px">
        <path d="M7 7H4v11h12V7h-3" fill="none" stroke="${c}" stroke-width="1.8"/>
        <path d="M10 13V2M6.5 5.5 10 2l3.5 3.5" fill="none" stroke="${c}" stroke-width="1.8"/></svg>`;
}

function show (): void
{
    const app = document.getElementById('app');
    if (!app || card) return;
    const H = HOME_HINT, T = H.TEXT;
    card = document.createElement('div');
    card.id = H.ELEMENT_ID;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', T.title);
    Object.assign(card.style, {
        position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: H.SCRIM, zIndex: '5', fontFamily: H.FONT, padding: '8px', boxSizing: 'border-box'
    });
    card.innerHTML = `
        <div class="box" style="background: ${H.CARD}; border: 2px solid ${H.BORDER}; border-radius: 6px; padding: 10px 16px 12px;
            max-width: ${H.MAX_WIDTH_PX}px; max-height: 100%; overflow: auto; box-sizing: border-box; color: ${H.COLOR};
            font-size: ${H.FONT_PX}px; line-height: 1.3; text-align: left">
            <p class="title" style="margin: 0 0 6px; color: ${H.TITLE_COLOR}; font-size: ${H.TITLE_PX}px; text-align: center">${T.title}</p>
            <p style="margin: 0 0 4px">${T.intro}</p>
            <p style="margin: 0">${T.share}${shareIcon()}</p>
            <p style="margin: 0 0 2px 18px; color: ${H.DIM_COLOR}">${T.shareMore}</p>
            <p style="margin: 0">${T.add}</p>
            <p style="margin: 0 0 6px">${T.open}</p>
            <p style="margin: 0 0 8px; color: ${H.DIM_COLOR}">${T.note}</p>
            <div style="text-align: center"><button type="button" style="font: inherit; font-size: ${H.TITLE_PX}px;
                color: ${H.CARD}; background: ${H.TITLE_COLOR}; border: none; border-radius: 4px; padding: 4px 22px;
                cursor: pointer">${T.button}</button></div>
        </div>`;
    // Taps and clicks on the card stay here: Phaser listens on the window too and would see them on the title behind.
    for (const type of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click']) {
        card.addEventListener(type, e => e.stopPropagation());
    }
    const button = card.querySelector('button')!;
    button.addEventListener('click', dismiss);
    button.addEventListener('touchend', e => { e.preventDefault(); dismiss(); });     // no 300 ms wait, no ghost click
    window.addEventListener('keydown', onKey, true);
    app.appendChild(card);
}

/** Watches for the title (call once, at start): an iPhone in the browser gets the card there once a visit. */
export function installHomeHint (game: Phaser.Game): void
{
    let titleMs = 0;
    const step = (_time: number, delta: number) => {
        if (shownThisVisit) return;
        titleMs = game.scene.isActive('Title') ? titleMs + delta : 0;
        if (titleMs < HOME_HINT.SHOW_AFTER_MS) return;
        shownThisVisit = true;
        if (shouldShowHomeHint(environment())) show();
        game.events.off(Phaser.Core.Events.STEP, step);
    };
    game.events.on(Phaser.Core.Events.STEP, step);
}
