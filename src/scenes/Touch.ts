import Phaser, { Scene } from 'phaser';
import { ASSETS, DIALOGUE, TAP, TOUCH } from '../config/constants';
import { state } from '../core/state';
import { buttonAt, landsOnDpad, touchKeys, type TouchButton, type TouchKey } from '../core/touch';
import { touchHeld, type VirtualKey } from '../systems/Input';
import { skipButton, touchControls } from '../systems/tap';

/**
 * On-screen touch controls (M9): a scene that runs over every other one from the start (launched by Preload) and, on a
 * touch screen while a level is played, draws the cross and the buttons and writes the keys the fingers hold into
 * `touchHeld` — Input merges them with the keyboard, so the game cannot tell them apart. On the boat (the River scene)
 * the cross only steers sideways and there are no claws. While paused only the pause button shows (to go on). During a
 * little scene in the level (M12 step 11, `state.inCutscene`) the cat is not the player's: no cross and no buttons, only
 * "Preskočiť" (= Esc) under the dialogue box, and a tap anywhere else = Enter (hurries the line). Nothing else here: no
 * gameplay, no events.
 */
/** Keys that do nothing on the boat: there is nothing to climb and nothing to claw. */
const NOT_ON_BOAT: readonly TouchKey[] = ['up', 'down', 'claw'];
const NOT_ON_RUN: readonly TouchKey[] = [...NOT_ON_BOAT, 'meow'];      // the bear's run (M13): nothing scares the bear

export class Touch extends Scene
{
    private gfx!: Phaser.GameObjects.Graphics;
    private meowIcon!: Phaser.GameObjects.Image;
    /** Fingers by pointer id: whether each landed on the cross (it steers with it until lifted). */
    private readonly fingers = new Map<number, boolean>();
    /** Where fingers touched down since the last frame: a quick tap (down and up between two frames) still presses. */
    private readonly taps: { x: number; y: number }[] = [];
    /** Shown now, and the keys held (for the test API). */
    visible = false;
    held: TouchKey[] = [];
    /** Which controls: a platform level's, the boat's, or a little scene's (only "Preskočiť"). */
    mode: 'level' | 'boat' | 'run' | 'scene' = 'level';
    private drawn = '';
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
        // A finger, or with the touch controls set to "always" also a mouse (to try them on a computer).
        this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => { if (p.wasTouch || p === this.input.mousePointer) this.taps.push({ x: p.x, y: p.y }); });
        this.gfx = this.add.graphics();
        const m = TOUCH.LAYOUT.buttons.meow;
        this.meowIcon = this.add.image(m.x, m.y, ASSETS.CAT.head.key).setAlpha(TOUCH.ICON_ALPHA).setVisible(false);
        this.skip = skipButton(this, TAP.SKIP.LEVEL_TOP, () => this.sceneKeys.add('back'), DIALOGUE.DEPTH).setVisible(false);
        this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => { if (this.mode === 'scene') this.sceneFingers.add(p.id); });
        this.input.on(Phaser.Input.Events.POINTER_UP, (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
            if (this.mode === 'scene' && this.sceneFingers.has(p.id) && over.length === 0) this.sceneKeys.add('confirm');
            this.sceneFingers.delete(p.id);
        });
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
        this.mode = inScene ? 'scene' : run ? 'run' : boat ? 'boat' : 'level';
        if (!show || inScene) this.taps.length = 0;     // taps on other screens (the menu) are not button presses
        const keys = show && !inScene ? this.read(paused) : new Set<TouchKey>();
        if (boat) for (const k of run ? NOT_ON_RUN : NOT_ON_BOAT) keys.delete(k);
        touchHeld.clear();
        for (const k of keys) touchHeld.add(k);
        if (inScene) for (const k of this.sceneKeys) touchHeld.add(k);
        this.sceneKeys.clear();
        this.skip.setVisible(inScene);
        this.visible = show;
        this.held = [...keys].sort();
        this.draw(show, paused, keys);
    }

    /** The keys the fingers on the screen hold now (while paused, only the pause button counts). */
    private read (paused: boolean): Set<TouchKey>
    {
        const L = TOUCH.LAYOUT;
        const down = this.input.manager.pointers.filter(p => p.isDown && (p.wasTouch || p === this.input.mousePointer));
        for (const id of [...this.fingers.keys()]) if (!down.some(p => p.id === id)) this.fingers.delete(id);
        for (const p of down) if (!this.fingers.has(p.id)) this.fingers.set(p.id, !paused && landsOnDpad(L, p.downX, p.downY));
        const keys = touchKeys(L, down.map(p => ({ x: p.x, y: p.y, onDpad: this.fingers.get(p.id)! })));
        for (const t of this.taps.splice(0)) {          // quick taps on a button count for this frame
            const b = buttonAt(L, t.x, t.y);
            if (b && !landsOnDpad(L, t.x, t.y)) keys.add(b);
        }
        if (paused) for (const k of [...keys]) if (k !== 'pause') keys.delete(k);
        return keys;
    }

    /** Redraws only when something changed (shown, paused, or which keys are held). */
    private draw (show: boolean, paused: boolean, keys: Set<TouchKey>): void
    {
        const state = `${show}|${paused}|${this.mode}|${[...keys].sort().join(',')}`;
        if (state === this.drawn) return;
        this.drawn = state;
        const g = this.gfx.clear(), T = TOUCH, L = T.LAYOUT;
        this.meowIcon.setVisible(show && !paused && this.mode !== 'scene' && this.mode !== 'run');
        if (!show || this.mode === 'scene') return;
        const disc = (x: number, y: number, r: number, on: boolean) => {
            g.fillStyle(T.FILL, on ? T.PRESSED_ALPHA : T.ALPHA).fillCircle(x, y, r);
            g.lineStyle(1, T.EDGE, on ? T.PRESSED_EDGE_ALPHA : T.EDGE_ALPHA).strokeCircle(x, y, r);
        };
        const icon = () => g.fillStyle(T.ICON, T.ICON_ALPHA).lineStyle(2, T.ICON, T.ICON_ALPHA);
        // Pause: two bars.
        const p = L.buttons.pause;
        disc(p.x, p.y, p.r, keys.has('pause'));
        icon();
        g.fillRect(p.x - 4, p.y - 4, 3, 8).fillRect(p.x + 1, p.y - 4, 3, 8);
        if (paused) return;
        // The cross: a soft disc with four arms (on the boat only the sideways ones); the arms held light up.
        const run = this.mode === 'run', boat = this.mode === 'boat' || run;
        const d = L.dpad, w = T.ARM_W / 2, reach = d.r - 4;
        disc(d.x, d.y, d.r, false);
        const allArms: [TouchKey, number, number, number, number][] = [
            ['left', d.x - reach, d.y - w, reach - w, 2 * w], ['right', d.x + w, d.y - w, reach - w, 2 * w],
            ['up', d.x - w, d.y - reach, 2 * w, reach - w], ['down', d.x - w, d.y + w, 2 * w, reach - w]
        ];
        const arms = allArms.filter(([k]) => !boat || (k !== 'up' && k !== 'down'));
        for (const [k, x, y, aw, ah] of arms) g.fillStyle(T.FILL, keys.has(k) ? T.PRESSED_ALPHA + 0.2 : T.ALPHA + 0.08).fillRect(x, y, aw, ah);
        g.fillStyle(T.FILL, T.ALPHA + 0.08).fillRect(d.x - w, d.y - w, 2 * w, 2 * w);
        icon();
        const tri = (cx: number, cy: number, dx: number, dy: number) =>      // a little arrow head pointing (dx, dy)
            g.fillTriangle(cx + dx * 4, cy + dy * 4, cx - dx * 3 - dy * 4, cy - dy * 3 + dx * 4, cx - dx * 3 + dy * 4, cy - dy * 3 - dx * 4);
        tri(d.x - reach + 8, d.y, -1, 0); tri(d.x + reach - 8, d.y, 1, 0);
        if (!boat) { tri(d.x, d.y - reach + 8, 0, -1); tri(d.x, d.y + reach - 8, 0, 1); }
        // Jump: an upward chevron. Meow: the cat's head (an image). Claw: three slashes.
        for (const [name, b] of Object.entries(L.buttons) as [TouchButton, { x: number; y: number; r: number }][]) {
            if (name === 'pause' || (boat && name === 'claw') || (run && name === 'meow')) continue;
            disc(b.x, b.y, b.r, keys.has(name));
        }
        icon();
        const j = L.buttons.jump;
        g.beginPath().moveTo(j.x - 9, j.y + 4).lineTo(j.x, j.y - 6).lineTo(j.x + 9, j.y + 4).strokePath();
        const c = L.buttons.claw;
        if (!boat) for (const k of [-4, 0, 4]) g.lineBetween(c.x + k - 3, c.y + 5, c.x + k + 3, c.y - 5);
    }
}
