import { TOUCH } from '../config/constants';
import { playerSettings } from '../core/settings';
import { touchScreen } from './tap';
import type { DeviceRows } from '../core/menu';

/**
 * Vibration (M19): a short buzz when a touch button is pressed. Only where the browser can vibrate on a touch screen
 * (Android's Chrome, Samsung Internet, Firefox; never an iPhone, where `navigator.vibrate` does not exist; a computer's
 * Chrome has it but no motor, hence the touch screen too). Settings has the switch ("vibrácie") only there.
 */
export const canVibrate = (): boolean => typeof navigator.vibrate === 'function' && touchScreen();

/** What Settings shows on this device (M19): the buttons' look on a touch screen, the vibration where it can vibrate. */
export const deviceRows = (): DeviceRows => ({ look: touchScreen(), vibrate: canVibrate() });

/** A buzz of `ms`, if the player wants them and the browser can (a browser that refuses it changes nothing). */
export function buzz (ms: number = TOUCH.VIBRATE_MS): void
{
    if (!playerSettings.vibrate || !canVibrate()) return;
    try {
        navigator.vibrate(ms);
    } catch {
        // Not allowed here (e.g. no tap on the page yet): no buzz.
    }
}
