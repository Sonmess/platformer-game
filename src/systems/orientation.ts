import Phaser from 'phaser';
import { ORIENTATION } from '../config/constants';
import { touchControls } from './tap';

/**
 * Sideways only (M9): with the touch controls on and the screen taller than wide, a page overlay asks to turn the phone
 * ("Otoč telefón"), and a level that is being played pauses (as if its pause button had been pressed; after turning back
 * the pause screen waits for a tap). The overlay is plain HTML over the canvas: it needs no scene and shows at once.
 */
let pauseRequested = false;
let portrait = false;
/** The overlay's line of text (its language follows the game's, M10). */
let overlayText: HTMLParagraphElement | null = null;

/** A level scene asks once per frame: should it pause now (the phone was turned upright)? */
export function takePauseRequest (): boolean
{
    const r = pauseRequested;
    pauseRequested = false;
    return r;
}

/** Upright with the touch controls on (the overlay is showing); for the test API. */
export const isPortrait = (): boolean => portrait;

/** Creates the overlay and watches the screen's shape (call once, at start). */
export function installOrientationGuard (game: Phaser.Game): void
{
    const O = ORIENTATION;
    const overlay = document.createElement('div');
    overlay.id = O.ELEMENT_ID;
    overlay.setAttribute('role', 'alert');
    overlay.innerHTML = `
        <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
            <g class="phone"><rect x="30" y="14" width="36" height="68" rx="6" fill="none" stroke="${O.COLOR}" stroke-width="5"/>
            <rect x="42" y="72" width="12" height="4" rx="2" fill="${O.COLOR}"/></g>
        </svg>
        <p>${O.TEXT}</p>`;
    Object.assign(overlay.style, {
        position: 'fixed', inset: '0', display: 'none', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: '12px', background: O.BACKGROUND, color: O.COLOR, fontFamily: O.FONT, fontSize: '22px', textAlign: 'center', zIndex: '10'
    });
    const style = document.createElement('style');
    style.textContent = `#${O.ELEMENT_ID} .phone { transform-origin: 48px 48px; animation: turn-phone ${O.TURN_MS}ms ease-in-out infinite; }
        @keyframes turn-phone { 0%, 30% { transform: rotate(0deg); } 60%, 100% { transform: rotate(-90deg); } }`;
    document.head.appendChild(style);
    document.body.appendChild(overlay);
    overlayText = overlay.querySelector('p');

    const check = () => {
        const upright = window.innerHeight > window.innerWidth && touchControls();
        if (upright === portrait) return;
        portrait = upright;
        overlay.style.display = upright ? 'flex' : 'none';
        // A level being played pauses (it reads the request on its next frame); nothing else needs to.
        if (upright && (game.scene.isActive('Game') || game.scene.isActive('River') || game.scene.isActive('Chase'))) pauseRequested = true;
    };
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    game.events.on(Phaser.Core.Events.STEP, check);       // also when the touch controls are switched on or off
    check();
}

/** The overlay's text in the language in force (after a switch of language). */
export function refreshOrientationText (): void
{
    if (overlayText) overlayText.textContent = ORIENTATION.TEXT;
}

let fullscreenAsks = 0;

/** How many times full screen was asked for (for the test API: headless browsers may refuse it). */
export const fullscreenRequests = (): number => fullscreenAsks;

/**
 * Full screen and sideways, asked for from a tap (browsers allow it only from a user's gesture): with the touch controls
 * on and not already full screen. Where the browser refuses either, the game simply goes on in the page.
 */
export function goFullscreen (scale: Phaser.Scale.ScaleManager): void
{
    if (!touchControls() || scale.isFullscreen || !scale.fullscreen.available) return;
    fullscreenAsks++;
    scale.startFullscreen();
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    orientation?.lock?.('landscape').catch(() => { /* not allowed here (e.g. desktop, iOS): the overlay asks instead */ });
}
