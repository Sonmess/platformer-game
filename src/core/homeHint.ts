// Full screen on an iPhone (2026-12-13): which players get the "add to home screen" card. Phaser-free; unit-tested in
// tests/unit/homeHint.test.ts.

/** What the page knows about where it runs. */
export interface HomeHintEnv
{
    userAgent: string;
    /** Safari's own flag: opened from the home screen (`navigator.standalone`; undefined elsewhere). */
    standalone?: boolean;
    /** The `display-mode` media query says standalone or fullscreen (a home screen web app, any browser). */
    displayModeApp: boolean;
    /** The player closed the card before. */
    dismissed: boolean;
}

/**
 * An iPhone (or iPod touch): every browser there is WebKit and none can put a page full screen, so the only way is a home
 * screen web app. An iPad says "Macintosh" and can go full screen in the browser (the title's first tap asks), so it gets
 * no card; neither does Android, where the first tap goes full screen.
 */
export const isIPhone = (userAgent: string): boolean => /\b(iPhone|iPod)\b/.test(userAgent);

/** Already running as a home screen web app (then it is as full screen as an iPhone allows). */
export const runsAsApp = (env: Pick<HomeHintEnv, 'standalone' | 'displayModeApp'>): boolean =>
    env.standalone === true || env.displayModeApp;

/** Show the card: an iPhone in the browser, not closed before. */
export const shouldShowHomeHint = (env: HomeHintEnv): boolean =>
    isIPhone(env.userAgent) && !runsAsApp(env) && !env.dismissed;
