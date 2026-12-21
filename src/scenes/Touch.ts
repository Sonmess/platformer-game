import Phaser, { Scene } from 'phaser';
import { ASSETS, DIALOGUE, TAP, TOUCH, levelIsSled } from '../config/constants';
import { playerSettings } from '../core/settings';
import { state } from '../core/state';
import { buttonAt, buzzButtons, floatLanding, followAnchor, keysForMode, landsOnDpad, newlyPressed, touchKeys, type TouchKey, type TouchMode } from '../core/touch';
import { layoutInCss, touchLayout } from '../core/touchLayout';
import type { TouchLayout } from '../core/touch';
import { touchHeld, type VirtualKey } from '../systems/Input';
import { skipButton, touchControls } from '../systems/tap';
import { TouchLayer } from '../systems/TouchLayer';
import { buzz } from '../systems/haptics';

/** A colour (0xRRGGBB) with an alpha, for the 2D canvas. */
const rgba = (c: number, a: number) => `rgba(${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}, ${a})`;

/**
 * On-screen touch controls (M9): a scene that runs over every other one from the start (launched by Preload) and, on a
 * touch screen while a level is played, draws the cross and the buttons and writes the keys the fingers hold into
 * `touchHeld` — Input merges them with the keyboard, so the game cannot tell them apart. On the boat (the River scene)
 * the cross only steers sideways and there are no claws. While paused only the pause button shows (to go on). During a
 * little scene in the level (M12 step 11, `state.inCutscene`) the cat is not the player's: no cross and no buttons, only
 * "Preskočiť" (= Esc) under the dialogue box, and a tap anywhere else = Enter (hurries the line). Nothing else here: no
 * gameplay, no events. On the sled (M16) there is no claw, and the cross's up jumps (there is nothing to climb).
 * Since M19 step 1 the buttons are drawn on their own layer over the whole screen (`TouchLayer`, the black bars beside
 * the game included) and the fingers come from the whole window; positions stay in game px (outside 0..WIDTH in the bars).
 * M19 step 5b: with `playerSettings.dpad` 'float' the cross comes where a thumb lands on the left (`landsInFloat`),
 * steers by the slide from there and follows a thumb that slides far; with no thumb on it, it rests faintly where it was
 * last used (a thumb put back near it takes it as it is), in the corner at a level's start.
 */

export class Touch extends Scene
{
    private layer!: TouchLayer;
    private meowIcon!: CanvasImageSource;
    /** Fingers by pointer id: whether each landed on the cross (it steers with it until lifted), and the floating
     *  cross's centre for it. */
    private readonly fingers = new Map<number, { onDpad: boolean; anchor?: { x: number; y: number } }>();
    /** The floating cross's centre now (the first thumb on it), game px; null while it rests (or the cross is fixed). */
    floatAt: { x: number; y: number } | null = null;
    /** Where the floating cross rests (last used), game px; null = in the corner (a level's start, a new screen size). */
    floatRest: { x: number; y: number } | null = null;
    /** Shown now, and the keys held (for the test API). */
    visible = false;
    held: TouchKey[] = [];
    /** Which controls: a platform level's, the boat's, or a little scene's (only "Preskočiť"). */
    mode: TouchMode = 'level';
    private drawn = '';
    /** Where the buttons sit on this screen (M19 step 2), in game px, made anew when the screen's size changes. */
    layout!: TouchLayout;
    /** The buttons that buzz held last frame (M19): a buzz only when one is newly pressed. */
    private buzzing = new Set<TouchKey>();
    private skip!: Phaser.GameObjects.Container;
    /** Keys a tap pressed during a little scene, held for one frame (Enter, or Esc from the button). */
    private readonly sceneKeys = new Set<VirtualKey>();
    /** Fingers that touched down during the scene: only their taps count (not a thumb lifted off the cross). */
    private readonly sceneFingers = new Set<number>();

    constructor ()
    {
        super('Touch');
    }

    create ()
    {
        this.input.addPointer(TOUCH.POINTERS - 1);
        // The buttons' fingers: a finger, or with the touch controls set to "always" also a mouse (to try them on a computer).
        this.layer = new TouchLayer(this.game);
        this.meowIcon = this.textures.get(ASSETS.CAT.head.key).getSourceImage() as CanvasImageSource;
        this.drawn = '';
        // Skip (= Esc) under the dialogue box, hidden until a little scene plays (an icon since M19: no text to re-text).
        this.skip = skipButton(this, TAP.SKIP.LEVEL_TOP, () => this.sceneKeys.add('back'), DIALOGUE.DEPTH).setVisible(false);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.layer.destroy());
        this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => { if (this.mode === 'scene') this.sceneFingers.add(p.id); });
        this.input.on(Phaser.Input.Events.POINTER_UP, (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
            if (this.mode === 'scene' && this.sceneFingers.has(p.id) && over.length === 0) this.sceneKeys.add('confirm');
            this.sceneFingers.delete(p.id);
        });
    }

    /** The buttons' layout in the layer's CSS px (for the test API: sizes under the thumb). */
    get layoutCss (): TouchLayout
    {
        return layoutInCss(this.layout, this.layer.screen());
    }


    update ()
    {
        // On the boat the cross only steers sideways and there are no claws; the bear's run (M13) has no meow either.
        const on = (k: string) => this.scene.isActive(k) || this.scene.isPaused(k);
        const run = on('Chase'), boat = on('River') || run;
        const paused = ['Game', 'River', 'Chase'].some(k => this.scene.isPaused(k));
        const show = touchControls() && (boat || this.scene.isActive('Game') || paused);
        // A little scene: in a platform level, or the opening of the bear's run (M13 step 8); never on the boat.
        const inScene = show && !paused && !on('River') && state.inCutscene;
        this.mode = inScene ? 'scene' : run ? 'run' : boat ? 'boat' : levelIsSled(state.level) ? 'sled' : 'level';
        if (!show || inScene) this.layer.clearDowns();  // taps on other screens (the menu) are not button presses
        const resized = this.layer.measure();
        if (resized || !this.layout) {
            this.layout = touchLayout(TOUCH.SPEC, this.layer.screen());
            this.floatRest = null;
        }
        if (!show || inScene) this.floatAt = null;
        if (!show) this.floatRest = null;               // off the level (title, results): back in the corner
        const held = show && !inScene ? this.read(paused) : new Set<TouchKey>();
        const keys = keysForMode(held, this.mode);
        const buzzing = buzzButtons(held, this.mode);
        if (newlyPressed(this.buzzing, buzzing)) buzz();        // M19: a short buzz, where the browser can vibrate
        this.buzzing = buzzing;
        touchHeld.clear();
        for (const k of keys) touchHeld.add(k);
        if (inScene) for (const k of this.sceneKeys) touchHeld.add(k);
        this.sceneKeys.clear();
        this.skip.setVisible(inScene);
        this.visible = show;
        this.held = [...keys].sort();
        this.draw(show, paused, keys, resized);
    }

    /** The keys the fingers on the screen hold now (while paused, only the pause button counts). */
    private read (paused: boolean): Set<TouchKey>
    {
        const L = this.layout, float = playerSettings.dpad === 'float';
        const down = this.layer.pointers();
        for (const id of [...this.fingers.keys()]) if (!down.some(p => p.id === id)) this.fingers.delete(id);
        for (const p of down) {
            if (this.fingers.has(p.id)) continue;
            if (paused) this.fingers.set(p.id, { onDpad: false });
            else if (!float) this.fingers.set(p.id, { onDpad: landsOnDpad(L, p.downX, p.downY) });
            else {
                const anchor = floatLanding(L, this.floatRest ?? L.dpad, p.downX, p.downY);
                this.fingers.set(p.id, anchor ? { onDpad: true, anchor: { x: anchor.x, y: anchor.y } } : { onDpad: false });
            }
        }
        this.floatAt = null;
        for (const p of down) {         // a thumb sliding far draws the floating centre after it
            const f = this.fingers.get(p.id)!;
            if (!f.anchor) continue;
            f.anchor = followAnchor(f.anchor, p.x, p.y, L.float.follow);
            this.floatAt ??= f.anchor;
        }
        if (this.floatAt) this.floatRest = { ...this.floatAt };
        const keys = touchKeys(L, down.map(p => ({ x: p.x, y: p.y, ...this.fingers.get(p.id)! })));
        for (const t of this.layer.takeDowns()) {       // quick taps on a button count for this frame
            const b = buttonAt(L, t.x, t.y);
            if (b && (float || !landsOnDpad(L, t.x, t.y))) keys.add(b);
        }
        if (paused) for (const k of [...keys]) if (k !== 'pause') keys.delete(k);
        return keys;
    }

    /** Redraws only when something changed (shown, paused, the keys held, the look, or the screen's size). */
    private draw (show: boolean, paused: boolean, keys: Set<TouchKey>, resized: boolean): void
    {
        const rest = this.floatAt ?? this.floatRest, at = rest ? `${!!this.floatAt}:${Math.round(rest.x)},${Math.round(rest.y)}` : '-';
        const state = `${show}|${paused}|${this.mode}|${playerSettings.touchLook}|${playerSettings.dpad}|${at}|${[...keys].sort().join(',')}`;
        if (state === this.drawn && !resized) return;
        this.drawn = state;
        if (!show || this.mode === 'scene') { this.layer.clear(); return; }
        const g = this.layer.begin(), T = TOUCH, S = T.LOOKS[playerSettings.touchLook], L = this.layout, base = T.ICON_BASE;
        const circle = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };
        // k = the button's size against its M9 size (ICON_BASE): edges and icons grow with it.
        const disc = (x: number, y: number, r: number, k: number, on: boolean) => {
            circle(x, y, r);
            const a = on ? S.pressedFillAlpha : S.fillAlpha;
            if (a > 0) { g.fillStyle = rgba(on ? S.pressedFill : S.fill, a); g.fill(); }
            g.lineWidth = S.edgeW * Math.min(k, 1.6);
            g.strokeStyle = rgba(S.edge, on ? S.pressedEdgeAlpha : S.edgeAlpha);
            g.stroke();
        };
        const icon = (k: number, on: boolean) => {
            g.fillStyle = g.strokeStyle = on ? rgba(S.pressedIcon, 1) : rgba(S.icon, S.iconAlpha);
            g.lineWidth = S.iconW * k;
            g.lineCap = g.lineJoin = 'round';
        };
        /** A button: its disc and icon, shrunk round its centre while pressed. */
        const button = (b: { x: number; y: number; r: number }, k: number, on: boolean, drawIcon: () => void) => {
            g.save();
            if (on && S.pressedScale !== 1) {
                g.translate(b.x, b.y); g.scale(S.pressedScale, S.pressedScale); g.translate(-b.x, -b.y);
            }
            disc(b.x, b.y, b.r, k, on);
            icon(k, on);
            drawIcon();
            g.restore();
        };
        // Pause: two bars.
        const p = L.buttons.pause, kp = p.r / base.pause;
        button(p, kp, keys.has('pause'), () => {
            g.fillRect(p.x - 4 * kp, p.y - 4 * kp, 3 * kp, 8 * kp);
            g.fillRect(p.x + 1 * kp, p.y - 4 * kp, 3 * kp, 8 * kp);
        });
        if (paused) return;
        // The cross: a disc with four arms (on the boat only the sideways ones); the arms held light up.
        const boat = this.mode === 'boat' || this.mode === 'run', noClaw = boat || this.mode === 'sled';
        // The floating cross (M19 step 5b) under the thumb; with no thumb on it, faint where it was last used.
        const float = playerSettings.dpad === 'float', resting = float && !this.floatAt, fc = float ? this.floatAt ?? this.floatRest : null;
        const d = fc ? { ...L.dpad, x: fc.x, y: fc.y } : L.dpad, kd = d.r / base.dpad, w = T.ARM_W / 2 * kd, reach = d.r - 4 * kd;
        if (resting) g.globalAlpha = T.FLOAT_REST_ALPHA;
        disc(d.x, d.y, d.r, kd, false);
        const allArms: [TouchKey, number, number, number, number][] = [
            ['left', d.x - reach, d.y - w, reach - w, 2 * w], ['right', d.x + w, d.y - w, reach - w, 2 * w],
            ['up', d.x - w, d.y - reach, 2 * w, reach - w], ['down', d.x - w, d.y + w, 2 * w, reach - w]
        ];
        const arms = allArms.filter(([k]) => !boat || (k !== 'up' && k !== 'down'));
        for (const [k, x, y, aw, ah] of arms) {
            g.fillStyle = keys.has(k) ? rgba(S.pressedFill, S.pressedArmAlpha) : rgba(S.arm, S.armAlpha);
            g.fillRect(x, y, aw, ah);
        }
        g.fillStyle = rgba(S.arm, S.armAlpha);
        g.fillRect(d.x - w, d.y - w, 2 * w, 2 * w);
        const tri = (cx: number, cy: number, dx: number, dy: number, on: boolean) => {     // an arrow head pointing (dx, dy)
            icon(kd, on);
            dx *= kd; dy *= kd;
            g.beginPath();
            g.moveTo(cx + dx * 4, cy + dy * 4);
            g.lineTo(cx - dx * 3 - dy * 4, cy - dy * 3 + dx * 4);
            g.lineTo(cx - dx * 3 + dy * 4, cy - dy * 3 - dx * 4);
            g.closePath();
            g.fill();
        };
        const tip = reach - 8 * kd;
        tri(d.x - tip, d.y, -1, 0, keys.has('left')); tri(d.x + tip, d.y, 1, 0, keys.has('right'));
        if (!boat) { tri(d.x, d.y - tip, 0, -1, keys.has('up')); tri(d.x, d.y + tip, 0, 1, keys.has('down')); }
        g.globalAlpha = 1;
        // Jump: an upward chevron. Meow: the cat's head (an image). Claw: three slashes.
        const j = L.buttons.jump, kj = j.r / base.jump;
        button(j, kj, keys.has('jump'), () => {
            g.beginPath();
            g.moveTo(j.x - 9 * kj, j.y + 4 * kj); g.lineTo(j.x, j.y - 6 * kj); g.lineTo(j.x + 9 * kj, j.y + 4 * kj);
            g.stroke();
        });
        const c = L.buttons.claw, kc = c.r / base.small;
        if (!noClaw) button(c, kc, keys.has('claw'), () => {
            for (const k of [-4, 0, 4]) {
                g.beginPath();
                g.moveTo(c.x + (k - 3) * kc, c.y + 5 * kc); g.lineTo(c.x + (k + 3) * kc, c.y - 5 * kc);
                g.stroke();
            }
        });
        const m = L.buttons.meow, km = m.r / base.small, img = this.meowIcon as HTMLImageElement, on = keys.has('meow');
        button(m, km, on, () => {
            g.globalAlpha = on ? 1 : S.iconAlpha;
            g.drawImage(img, m.x - img.width * km / 2, m.y - img.height * km / 2, img.width * km, img.height * km);
            g.globalAlpha = 1;
        });
    }
}
