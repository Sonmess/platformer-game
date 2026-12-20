import Phaser from 'phaser';
import { GAME, PHYSICS } from './constants';
import { Boot } from '../scenes/Boot';
import { Game } from '../scenes/Game';
import { Hud } from '../scenes/Hud';
import { GameOver } from '../scenes/GameOver';
import { LevelComplete } from '../scenes/LevelComplete';
import { Ending } from '../scenes/Ending';
import { Story } from '../scenes/Story';
import { Pause } from '../scenes/Pause';
import { Preload } from '../scenes/Preload';
import { River } from '../scenes/River';
import { Chase } from '../scenes/Chase';
import { Title } from '../scenes/Title';
import { Touch } from '../scenes/Touch';
import { MusicLoad } from '../scenes/MusicLoad';
import { Toast } from '../scenes/Toast';
import { DevOverlay } from '../scenes/DevOverlay';

export const gameConfig: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: GAME.WIDTH,
    height: GAME.HEIGHT,
    parent: GAME.PARENT_ID,
    backgroundColor: GAME.BACKGROUND,
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    physics: {
        default: 'arcade',
        arcade: { gravity: { x: 0, y: PHYSICS.gravity }, debug: false }
    },
    // Touch last: its buttons draw over every other scene (in dev the level-tuning overlay comes after it). Toast (the
    // badge popup, M18) over the screens, under the touch buttons.
    scene: [Boot, Preload, Title, Game, River, Chase, Hud, Pause, LevelComplete, GameOver, Story, Ending, MusicLoad, Toast, Touch,
        ...(import.meta.env.DEV ? [DevOverlay] : [])]
};
