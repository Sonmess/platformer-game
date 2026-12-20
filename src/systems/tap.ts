import Phaser from 'phaser';
import { GAME, HUD, TAP } from '../config/constants';
import { isTouchDevice } from '../core/touch';
import { playerSettings, touchControlsOn } from '../core/settings';

/** A touch screen (phone, tablet)? */
export const touchScreen = (): boolean =>
    isTouchDevice({ maxTouchPoints: navigator.maxTouchPoints ?? 0, touchEvents: 'ontouchstart' in window });

/**
 * Are the touch controls on (the setting "dotykové ovládanie": automaticky = on touch screens, vždy, nikdy)? Then the
 * level shows the touch buttons and the screens show buttons and hints for tapping instead of keys.
 */
export const touchControls = (): boolean => touchControlsOn(playerSettings.touch, touchScreen());

export type Tappable = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.GetBounds
    & { width: number; height: number; parentContainer: Phaser.GameObjects.Container | null };

/** What can be tapped on each scene now, by name (for the test API: it taps their centres). */
export const tapTargets = new Map<string, Map<string, Tappable>>();

/** Shown on screen: visible itself and in every container around it. */
function shown (obj: Tappable): boolean
{
    if (!obj.visible) return false;
    for (let c = obj.parentContainer; c; c = c.parentContainer) if (!c.visible) return false;
    return true;
}

/**
 * Tapping (or clicking) `obj` calls `fn` — only while it is shown. The hit area reaches TAP.PAD px around it (fingers
 * are not precise). `name` lists it for the test API.
 */
export function onTap (scene: Phaser.Scene, obj: Tappable, name: string, fn: (pointer: Phaser.Input.Pointer) => void, pad: number = TAP.PAD): void
{
    obj.setInteractive(new Phaser.Geom.Rectangle(-pad, -pad, obj.width + 2 * pad, obj.height + 2 * pad), Phaser.Geom.Rectangle.Contains);
    obj.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => { if (shown(obj)) fn(pointer); });
    const key = scene.sys.settings.key;
    if (!tapTargets.has(key)) {
        tapTargets.set(key, new Map());
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => tapTargets.delete(key));
    }
    tapTargets.get(key)!.set(name, obj);
}

/** The centres of everything tappable that is shown now, by scene and name. */
export function shownTapTargets (): Record<string, Record<string, { x: number; y: number }>>
{
    const out: Record<string, Record<string, { x: number; y: number }>> = {};
    for (const [scene, targets] of tapTargets) {
        for (const [name, obj] of targets) {
            if (!obj.scene || !shown(obj)) continue;
            const b = obj.getBounds();
            (out[scene] ??= {})[name] = { x: Math.round(b.centerX), y: Math.round(b.centerY) };
        }
    }
    return out;
}

/** A button for fingers: a label on a dark panel with a bright edge; tapping it calls `fn`. */
export function tapButton (scene: Phaser.Scene, x: number, y: number, label: string, name: string, fn: () => void, depth = 0): Phaser.GameObjects.Container
{
    const B = TAP.BUTTON;
    const text = scene.add.text(0, 0, label, {
        fontFamily: HUD.FONT_FAMILY, fontSize: B.FONT_SIZE, color: HUD.TEXT_COLOR, stroke: HUD.TEXT_STROKE,
        strokeThickness: HUD.TEXT_STROKE_WIDTH, testString: HUD.TEXT_METRICS
    }).setOrigin(0.5);
    const w = Math.max(B.MIN_W, text.width + 2 * B.PAD_X), h = text.height + 2 * B.PAD_Y;
    const panel = scene.add.rectangle(0, 0, w, h, B.FILL, B.ALPHA).setStrokeStyle(1, B.EDGE, B.EDGE_ALPHA);
    const button = scene.add.container(x, y, [panel, text]).setDepth(depth);
    onTap(scene, panel as unknown as Tappable, name, fn);
    return button;
}

/**
 * "Preskočiť" (M12 step 11): a button in the screen's top-right corner, its top at `top`; tapping it calls `fn`. Listed
 * for the test API as `skip`.
 */
export function skipButton (scene: Phaser.Scene, top: number, fn: () => void, depth = 0): Phaser.GameObjects.Container
{
    const button = tapButton(scene, 0, 0, TAP.SKIP.TEXT, 'skip', fn, depth);
    const panel = button.list[0] as Phaser.GameObjects.Rectangle;
    return button.setPosition(GAME.WIDTH - TAP.SKIP.MARGIN - panel.width / 2, top + panel.height / 2);
}
