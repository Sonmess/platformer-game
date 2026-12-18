// Full screen on a phone (2026-12-13, Android 2026-12-18): which players get a card over the title and which one.
// Phaser-free; unit-tested in tests/unit/homeHint.test.ts.

/** What the page knows about where it runs. */
export interface HomeHintEnv
{
    userAgent: string;
    /** Safari's own flag: opened from the home screen (`navigator.standalone`; undefined elsewhere). */
    standalone?: boolean;
    /** The `display-mode` media query says standalone or fullscreen (a home screen web app, any browser). */
    displayModeApp: boolean;
    /** The player closed a card before (either kind). */
    dismissed: boolean;
    /** A touch screen (phone, tablet): only there does the card speak of full screen. */
    touchScreen?: boolean;
    /** The browser said the game can be installed (`beforeinstallprompt`: Chrome, Edge, Samsung Internet). */
    installReady?: boolean;
}

/** 'iphone' = how to add the game to the home screen by hand; 'install' = a button that opens the browser's own install. */
export type HomeHintKind = 'iphone' | 'install';

/**
 * An iPhone (or iPod touch): every browser there is WebKit and none can put a page full screen, so the only way is a home
 * screen web app. An iPad says "Macintosh" and can go full screen in the browser (the title's first tap asks), so it gets
 * no iPhone card.
 */
export const isIPhone = (userAgent: string): boolean => /\b(iPhone|iPod)\b/.test(userAgent);

/** Already running as a home screen web app (then it is as full screen as the phone allows). */
export const runsAsApp = (env: Pick<HomeHintEnv, 'standalone' | 'displayModeApp'>): boolean =>
    env.standalone === true || env.displayModeApp;

/**
 * Which card, if any: none in the web app or once closed; an iPhone gets the steps by hand; another touch screen gets the
 * install button once its browser offers to install (Android: the app opens full screen and sideways). A computer gets none.
 */
export function homeHintKind (env: HomeHintEnv): HomeHintKind | null
{
    if (runsAsApp(env) || env.dismissed) return null;
    if (isIPhone(env.userAgent)) return 'iphone';
    if (env.touchScreen && env.installReady) return 'install';
    return null;
}

/** Show the iPhone card: an iPhone in the browser, not closed before. */
export const shouldShowHomeHint = (env: HomeHintEnv): boolean => homeHintKind(env) === 'iphone';
