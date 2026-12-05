import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';
import { installTestApi } from './testApi';
import { installOrientationGuard } from './systems/orientation';
import { fitToVisibleArea } from './systems/viewport';

const game = new Phaser.Game(gameConfig);
installOrientationGuard(game);
fitToVisibleArea(game);

if (import.meta.env.DEV) {
    installTestApi(game);
}
