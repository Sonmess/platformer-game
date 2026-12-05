import type Phaser from 'phaser';

/**
 * The game fits the part of the page the player actually sees. On an iPhone no browser can go full screen (Apple allows
 * it only for video), and a browser's bars may lie over the page instead of shrinking it, or the page may be zoomed in;
 * then the layout's height (100dvh) is more than is visible and the game was cut off at the top and bottom (Firefox on an
 * iPhone, held sideways). The visual viewport is what is on screen: `#app` (fixed, see style.css) takes its size and place,
 * and the game letterboxes itself inside it, clear of the notch (style.css pads it by the safe area).
 */
export function fitToVisibleArea (game: Phaser.Game, app: HTMLElement | null = document.getElementById('app')): void
{
    const view = window.visualViewport;
    if (!app || !view) return;          // an old browser: the CSS sizes it (100dvh)
    const apply = () => {
        app.style.width = `${view.width}px`;
        app.style.height = `${view.height}px`;
        app.style.transform = `translate(${view.offsetLeft}px, ${view.offsetTop}px)`;
        // Measure the new box now (Phaser by itself does it on a window resize or every 500 ms), then fit the game.
        game.scale.getParentBounds();
        game.scale.refresh();
    };
    view.addEventListener('resize', apply);
    view.addEventListener('scroll', apply);
    window.addEventListener('resize', apply);
    apply();
}
