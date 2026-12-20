import Phaser from 'phaser';
import { ASSETS, BADGES, CHASE, RIVER, SETTINGS, SKINS } from '../config/constants';
import { unlockedSkins } from '../core/badges';
import { browserStore } from '../core/progress';
import { playerSettings, saveSettings } from '../core/settings';
import { colorMap, recolor, SKIN_IDS, type SkinId } from '../core/skins';
import { badges } from './Badges';

/**
 * Cats of other colours (M18): every picture of the cat is redrawn with the skin's colours (src/core/skins.ts) and its
 * texture gets the new pixels (`TextureSource.updateSource`), so every sprite of it changes at once, in every scene.
 * The pictures as loaded are kept, to redraw from. The logo's cat (ASSETS.LOGO) and the page icons stay grey.
 */

/** Every texture with the cat in it: the platform cat's sheets, the HUD head, its portrait, the bear's run, the boat. */
export function catTextureKeys (): string[]
{
    const sheets = Object.values(ASSETS.CAT).filter((v): v is { key: string } & typeof v => typeof v === 'object' && 'key' in v);
    return [...sheets.map(s => s.key), ASSETS.PORTRAIT_CAT.key, CHASE.ART.CAT.key, RIVER.ART.BOAT.key];
}

/** The texture of a cat of each colour for the Rewards page (the first idle frame). */
export const skinPreviewKey = (skin: SkinId): string => `skin-preview-${skin}`;

const originals = new Map<string, CanvasImageSource>();
let worn: SkinId = 'grey';

/** The skin the cat wears now (test API). */
export const wornSkin = (): SkinId => worn;

/** The loaded picture of `key` (kept the first time it is redrawn). */
function original (textures: Phaser.Textures.TextureManager, key: string): CanvasImageSource
{
    if (!originals.has(key)) originals.set(key, textures.get(key).source[0].image as CanvasImageSource);
    return originals.get(key)!;
}

/** `image` (w × h) drawn on a new canvas in `skin`'s colours. */
function redraw (image: CanvasImageSource, w: number, h: number, skin: SkinId, sx = 0, sy = 0): HTMLCanvasElement
{
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, sx, sy, w, h, 0, 0, w, h);
    const map = colorMap(SKINS.grey, SKINS[skin]);
    if (map.size) {
        const data = ctx.getImageData(0, 0, w, h);
        recolor(data.data, map);
        ctx.putImageData(data, 0, 0);
    }
    return canvas;
}

/** Puts `skin` on every picture of the cat (the grey cat = the pictures as loaded). */
export function applySkin (textures: Phaser.Textures.TextureManager, skin: SkinId): void
{
    if (skin === worn && originals.size === 0) return;      // the grey cat as loaded: nothing to redraw
    for (const key of catTextureKeys()) {
        if (!textures.exists(key)) continue;
        const source = textures.get(key).source[0];
        source.updateSource(redraw(original(textures, key), source.width, source.height, skin));
    }
    worn = skin;
}

/** The little cats of the Rewards page, one texture per skin (made once). */
export function makeSkinPreviews (textures: Phaser.Textures.TextureManager): void
{
    const C = ASSETS.CAT;
    const image = original(textures, C.idle.key);
    for (const skin of SKIN_IDS) {
        if (!textures.exists(skinPreviewKey(skin))) textures.addCanvas(skinPreviewKey(skin), redraw(image, C.frameWidth, C.frameHeight, skin));
    }
}

/** The cats the earned badges let the player wear (grey always). */
export const wearable = (): SkinId[] => unlockedSkins(badges.earned, BADGES.REWARD, SKIN_IDS, 'grey');

/** The skin to wear: the chosen one while its badge is earned, else grey. */
export const chosenSkin = (): SkinId => wearable().includes(playerSettings.skin) ? playerSettings.skin : 'grey';

/** Wears `skin` (if earned): saved with the settings, on every cat at once. False when it is locked. */
export function wearSkin (textures: Phaser.Textures.TextureManager, skin: SkinId): boolean
{
    if (!wearable().includes(skin)) return false;
    if (playerSettings.skin !== skin) {
        playerSettings.skin = skin;
        saveSettings(browserStore(), SETTINGS.STORAGE_KEY, playerSettings);
    }
    if (worn !== skin) applySkin(textures, skin);
    return true;
}
