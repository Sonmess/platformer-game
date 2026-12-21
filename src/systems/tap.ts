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

/**
 * A button for fingers: a label over a tap area (an invisible rectangle, the container's first child); tapping it calls
 * `fn`. The screen's `main` button: gold text on a soft pill (TAP.BUTTON). The label is the child named `label`.
 */
export function tapButton (scene: Phaser.Scene, x: number, y: number, label: string, name: string, fn: () => void, depth = 0, main = false): Phaser.GameObjects.Container
{
    const B = TAP.BUTTON, P = B.PILL;
    const text = scene.add.text(0, 0, label, {
        fontFamily: HUD.FONT_FAMILY, fontSize: B.FONT_SIZE, color: main ? B.MAIN_COLOR : HUD.TEXT_COLOR, stroke: HUD.TEXT_STROKE,
        strokeThickness: HUD.TEXT_STROKE_WIDTH, testString: HUD.TEXT_METRICS
    }).setOrigin(0.5).setName('label');
    const w = Math.max(B.MIN_W, text.width + 2 * B.PAD_X), h = text.height + 2 * B.PAD_Y;
    const area = scene.add.rectangle(0, 0, w, h, 0x000000, 0);
    const pill = scene.add.graphics();
    if (main) pill.fillStyle(P.FILL, P.ALPHA).fillRoundedRect(-w / 2, -h / 2, w, h, Math.min(P.RADIUS, h / 2));
    const button = scene.add.container(x, y, [area, pill, text]).setDepth(depth);
    onTap(scene, area as unknown as Tappable, name, fn);
    return button;
}

/** Moves a `tapButton` in from the screen's side edges so that it keeps `margin` px from them (M19 step 5). */
export function keepOnScreen (button: Phaser.GameObjects.Container, margin: number): Phaser.GameObjects.Container
{
    const half = (button.list[0] as Phaser.GameObjects.Rectangle).width / 2;
    return button.setX(Phaser.Math.Clamp(button.x, margin + half, GAME.WIDTH - margin - half));
}

/**
 * Skip (M12 step 11; an icon since M19 step 5): a small button with ▶▶| in the screen's top-right corner, its top at
 * `top`; tapping it calls `fn`. Listed for the test API as `skip`.
 */
export function skipButton (scene: Phaser.Scene, top: number, fn: () => void, depth = 0): Phaser.GameObjects.Container
{
    const S = TAP.SKIP, P = S.PILL, I = S.ICON;
    const panel = scene.add.rectangle(0, 0, S.W, S.H, 0x000000, 0);
    const icon = scene.add.graphics().fillStyle(P.FILL, P.ALPHA).fillRoundedRect(-S.W / 2, -S.H / 2, S.W, S.H, Math.min(P.RADIUS, S.H / 2)).fillStyle(I.COLOR);
    const left = -(2 * I.W + I.BAR + 1) / 2, h = I.H / 2;
    for (const x of [left, left + I.W]) icon.fillTriangle(x, -h, x, h, x + I.W, 0);
    icon.fillRect(left + 2 * I.W + 1, -h, I.BAR, I.H);
    const button = scene.add.container(GAME.WIDTH - S.MARGIN - S.W / 2, top + S.H / 2, [panel, icon]).setDepth(depth);
    onTap(scene, panel as unknown as Tappable, 'skip', fn, S.TAP_PAD);
    return button;
}
