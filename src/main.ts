import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';
import { installTestApi } from './testApi';
import { installOrientationGuard } from './systems/orientation';
import { fitToVisibleArea } from './systems/viewport';
import { installHomeHint } from './systems/homeHint';
import { setAudioSession } from './core/audioSession';
import { AUDIO } from './config/constants';

// Before any sound: on an iPhone the game plays even with the silent switch on (Safari 17+).
setAudioSession(navigator as Navigator & { audioSession?: { type: string } }, AUDIO.SESSION_TYPE);

const game = new Phaser.Game(gameConfig);
installOrientationGuard(game);
fitToVisibleArea(game);
installHomeHint(game);

if (import.meta.env.DEV) {
    installTestApi(game);
}
