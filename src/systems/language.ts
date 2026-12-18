import { saveSettings, playerSettings, type Language } from '../core/settings';
import { browserStore } from '../core/progress';
import { SETTINGS } from '../config/constants';
import { texts } from '../config/texts';
import { refreshOrientationText } from './orientation';
import { EV, events } from '../core/events';

/**
 * The language in force (M10) outside the canvas: the page's `lang`, the browser tab's title and the "turn your phone"
 * overlay. Called once the settings are loaded and after every switch (the scenes read their texts as they draw).
 */
export function syncPage (): void
{
    document.documentElement.lang = playerSettings.language;
    document.title = texts().pageTitle;
    refreshOrientationText();
}

/**
 * Switches the game's language (Settings or the title's shortcut, the pause's Settings since 2026-12-18): saved with the
 * other settings, the page follows, and `language:change` tells the scenes running (the Hud, the Touch scene's
 * "Preskočiť") to re-text what they show. The title and the pause draw themselves again instead.
 */
export function setLanguage (language: Language): void
{
    if (language === playerSettings.language) return;
    playerSettings.language = language;
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    syncPage();
    events.emit(EV.LANGUAGE_CHANGE, { language });
}
