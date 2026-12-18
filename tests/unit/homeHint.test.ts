import { describe, expect, it } from 'vitest';
import { homeHintKind, isIPhone, runsAsApp, shouldShowHomeHint } from '../../src/core/homeHint';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Mobile Safari/537.36';

describe('the home screen hint (full screen on an iPhone)', () => {
    it('is for iPhones only, in any browser there', () => {
        expect(isIPhone(IPHONE_SAFARI)).toBe(true);
        expect(isIPhone(IPHONE_CHROME)).toBe(true);
        expect(isIPhone(IPAD)).toBe(false);          // an iPad can go full screen in the browser
        expect(isIPhone(ANDROID)).toBe(false);
    });

    it('knows a home screen web app by Safari\'s flag or by the display mode', () => {
        expect(runsAsApp({ standalone: true, displayModeApp: false })).toBe(true);
        expect(runsAsApp({ standalone: undefined, displayModeApp: true })).toBe(true);
        expect(runsAsApp({ standalone: false, displayModeApp: false })).toBe(false);
    });

    it('shows in the browser until closed, never in the web app', () => {
        const base = { userAgent: IPHONE_SAFARI, standalone: false, displayModeApp: false, dismissed: false };
        expect(shouldShowHomeHint(base)).toBe(true);
        expect(shouldShowHomeHint({ ...base, dismissed: true })).toBe(false);
        expect(shouldShowHomeHint({ ...base, standalone: true })).toBe(false);
        expect(shouldShowHomeHint({ ...base, displayModeApp: true })).toBe(false);
        expect(shouldShowHomeHint({ ...base, userAgent: ANDROID })).toBe(false);
    });

    it('offers the install on another touch screen once the browser can install, never on a computer', () => {
        const android = { userAgent: ANDROID, displayModeApp: false, dismissed: false, touchScreen: true, installReady: true };
        expect(homeHintKind(android)).toBe('install');
        expect(homeHintKind({ ...android, installReady: false })).toBeNull();   // not offered (yet), or Firefox
        expect(homeHintKind({ ...android, touchScreen: false })).toBeNull();    // a computer's Chrome
        expect(homeHintKind({ ...android, dismissed: true })).toBeNull();
        expect(homeHintKind({ ...android, displayModeApp: true })).toBeNull();
        expect(homeHintKind({ ...android, userAgent: IPHONE_CHROME })).toBe('iphone');
    });
});
