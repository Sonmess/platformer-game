import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';
import { installTestApi } from './testApi';
import { installOrientationGuard } from './systems/orientation';
import { fitToVisibleArea } from './systems/viewport';
import { installHomeHint } from './systems/homeHint';

const game = new Phaser.Game(gameConfig);
installOrientationGuard(game);
fitToVisibleArea(game);
installHomeHint(game);

if (import.meta.env.DEV) {
    installTestApi(game);
}
