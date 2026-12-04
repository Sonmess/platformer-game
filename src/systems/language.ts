import { saveSettings, playerSettings, type Language } from '../core/settings';
import { browserStore } from '../core/progress';
import { SETTINGS } from '../config/constants';
import { texts } from '../config/texts';
import { refreshOrientationText } from './orientation';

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

/** Switches the game's language (Settings or the title's shortcut): saved with the other settings, the page follows. */
export function setLanguage (language: Language): void
{
    playerSettings.language = language;
    saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    syncPage();
}
