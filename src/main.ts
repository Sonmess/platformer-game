import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';
import { installTestApi } from './testApi';
import { installOrientationGuard } from './systems/orientation';

const game = new Phaser.Game(gameConfig);
installOrientationGuard(game);

if (import.meta.env.DEV) {
    installTestApi(game);
}
