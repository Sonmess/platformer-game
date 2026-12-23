import Phaser, { Scene } from 'phaser';
import { ASSETS, CUTSCENE, FEATHERS, GAME, HUD, JUICE, LIVES, OWL_BOSS, levelHasMeow } from '../config/constants';
import { EV, events } from '../core/events';
import { state } from '../core/state';
import { touchControls } from '../systems/tap';

/** Runs in parallel with Game; only listens to events, never reaches into gameplay objects. */
export class Hud extends Scene
{
    private coinsText: Phaser.GameObjects.Text;
    private icon: Phaser.GameObjects.Image;
    private meowLabel: Phaser.GameObjects.Text;
    private meowBar: Phaser.GameObjects.Rectangle;
    private lifeIcons: Phaser.GameObjects.Image[] = [];
    private shown = 0;
    /** Story's endless lives (2026-12-23): ∞ left of the one head shown. */
    private endlessText?: Phaser.GameObjects.Text;
    /** The owl boss's lives, top centre during the fight. */
    private bossIcons: Phaser.GameObjects.Image[] = [];
    private bossLives = 0;
    /** Under the icon of the life it is on: a pip per claw hit that life takes, dimmed as they land (2026-12-20). */
    private bossPips: Phaser.GameObjects.Rectangle[] = [];
    private bossHitsShown = 0;
    /** False while the meow cooldown refills; exposed to the test API. */
    meowReady = true;

    constructor ()
    {
        super('Hud');
    }

    create ()
    {
        // Centre origin so the collect pop scales the icon in place.
        const icon = this.add.image(0, 0, FEATHERS.normal.key, 0);
        icon.setPosition(HUD.MARGIN + icon.width / 2, HUD.MARGIN + icon.height / 2);
        this.icon = icon;

        const style: Phaser.Types.GameObjects.Text.TextStyle = {
            fontFamily: HUD.FONT_FAMILY,
            fontSize: HUD.FONT_SIZE,
            color: HUD.TEXT_COLOR,
            stroke: HUD.TEXT_STROKE,
            strokeThickness: HUD.TEXT_STROKE_WIDTH,
            testString: HUD.TEXT_METRICS
        };
        this.coinsText = this.add.text(HUD.MARGIN + icon.width + HUD.ICON_GAP, icon.y, '', style).setOrigin(0, 0.5);

        // Meow readiness: the label dims and the bar under it refills during the cooldown.
        const bar = HUD.MEOW_BAR;
        this.meowReady = true;
        this.meowLabel = this.add.text(HUD.MARGIN, HUD.MARGIN + icon.height + HUD.ICON_GAP, this.meowText(), style);
        this.meowBar = this.add.rectangle(HUD.MARGIN, this.meowLabel.y + this.meowLabel.height + bar.GAP, bar.WIDTH, bar.HEIGHT, bar.COLOR)
            .setOrigin(0);
        // The bear's run has no meow (M13): no label, no bar.
        this.meowLabel.setVisible(levelHasMeow(state.level));
        this.meowBar.setVisible(levelHasMeow(state.level));

        // Lives in the top-right corner: one cat head per possible life, the row ending at the margin.
        this.shown = state.lives;
        this.lifeIcons = Array.from({ length: LIVES.MAX }, () => this.add.image(0, icon.y, ASSETS.CAT.head.key));
        const w = this.lifeIcons[0].width;
        this.lifeIcons.forEach((head, i) => {
            head.setX(GAME.WIDTH - HUD.MARGIN - w / 2 - (LIVES.MAX - 1 - i) * (w + HUD.LIVES_GAP));
            head.setVisible(state.endless ? i === LIVES.MAX - 1 : i < state.lives);
        });
        // Story: one head and ∞ (the lives never change, so onLives has nothing to show).
        const last = this.lifeIcons[LIVES.MAX - 1];
        this.endlessText = state.endless
            ? this.add.text(last.x - w / 2 - HUD.LIVES_ENDLESS_GAP, icon.y, HUD.LIVES_ENDLESS, style).setOrigin(1, 0.5)
            : undefined;

        // The owl boss's lives: one owl per life, top centre, shown only during the fight.
        this.bossLives = 0;
        const owlW = ASSETS.OWL.frameWidth * OWL_BOSS.HUD_SCALE;
        this.bossIcons = Array.from({ length: OWL_BOSS.HP }, (_, i) => this.add
            .image(GAME.WIDTH / 2 + (i - (OWL_BOSS.HP - 1) / 2) * (owlW + OWL_BOSS.HUD_GAP), icon.y + 2, ASSETS.OWL.key, ASSETS.OWL.frames.sit)
            .setScale(OWL_BOSS.HUD_SCALE).setVisible(false));
        const P = OWL_BOSS.HUD_PIP;
        this.bossHitsShown = 0;
        this.bossPips = Array.from({ length: OWL_BOSS.HITS }, () => this.add.rectangle(0, icon.y + 2 + P.BELOW_PX, P.SIZE, P.SIZE, P.COLOR).setVisible(false));

        this.renderCoins();
        events.on(EV.COIN_COLLECT, this.onCoin, this);
        events.on(EV.BOSS_START, this.onBossLives, this);
        events.on(EV.BOSS_HIT, this.onBossLives, this);
        events.on(EV.BOSS_RESET, this.onBossGone, this);
        events.on(EV.BOSS_DEFEAT, this.onBossDefeat, this);
        events.on(EV.BOSS_BEATEN, this.onBossDefeat, this);
        events.on(EV.PLAYER_MEOW, this.onMeow, this);
        events.on(EV.LIVES_CHANGE, this.onLives, this);
        // A little scene in the level: the dialogue box takes the top of the screen, the HUD steps aside meanwhile.
        this.cameras.main.setAlpha(state.inCutscene ? 0 : 1);
        events.on(EV.CUTSCENE_START, this.onCutsceneStart, this);
        events.on(EV.CUTSCENE_END, this.onCutsceneEnd, this);
        events.on(EV.LANGUAGE_CHANGE, this.onLanguage, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            events.off(EV.LANGUAGE_CHANGE, this.onLanguage, this);
            events.off(EV.COIN_COLLECT, this.onCoin, this);
            events.off(EV.BOSS_START, this.onBossLives, this);
            events.off(EV.BOSS_HIT, this.onBossLives, this);
            events.off(EV.BOSS_RESET, this.onBossGone, this);
            events.off(EV.BOSS_DEFEAT, this.onBossDefeat, this);
            events.off(EV.BOSS_BEATEN, this.onBossDefeat, this);
            events.off(EV.PLAYER_MEOW, this.onMeow, this);
            events.off(EV.LIVES_CHANGE, this.onLives, this);
            events.off(EV.CUTSCENE_START, this.onCutsceneStart, this);
            events.off(EV.CUTSCENE_END, this.onCutsceneEnd, this);
        });
    }

    /** The meow's label in the language in force (with the touch controls on, it names the button). */
    private meowText (): string
    {
        return touchControls() ? HUD.MEOW_LABEL_TOUCH : HUD.MEOW_LABEL;
    }

    /** The language was switched in the pause (2026-12-18): the label in the new one; the rest of the HUD has no words. */
    private onLanguage (): void
    {
        this.meowLabel.setText(this.meowText());
    }

    /** The meow's label as shown (for the test API). */
    get meowLabelText (): string
    {
        return this.meowLabel?.text ?? '';
    }

    private onCutsceneStart (): void
    {
        this.fadeTo(0);
    }

    private onCutsceneEnd (): void
    {
        this.fadeTo(1);
    }

    private fadeTo (alpha: number): void
    {
        const camera = this.cameras.main;
        this.tweens.killTweensOf(camera);
        this.tweens.add({ targets: camera, alpha, duration: CUTSCENE.HUD_FADE_MS });
    }

    /** The HUD is shown (not faded out for a little scene); exposed to the test API. */
    /** Whether the meow's label and bar show (not in the bear's run). */
    get meowShown (): boolean
    {
        return this.meowLabel.visible;
    }

    get shownNow (): boolean
    {
        return this.cameras.main.alpha > 0;
    }

    get coinsLabel (): string
    {
        return this.coinsText?.text ?? '';
    }

    /** Cat heads shown (lives; story: the run's lives behind the one head and ∞); exposed to the test API. */
    get livesShown (): number
    {
        return this.shown;
    }

    /** Whether ∞ stands for the lives (story); exposed to the test API. */
    get livesEndless (): boolean
    {
        return this.endlessText?.visible ?? false;
    }

    /** Owl icons shown (the boss's lives; 0 outside the fight); exposed to the test API. */
    get bossShown (): number
    {
        return this.bossLives;
    }

    /** Claw hits shown on the life the owl is on (dimmed pips); exposed to the test API. */
    get bossHits (): number
    {
        return this.bossHitsShown;
    }

    /** The fight starts (all icons pop in), a claw hit (a pip dims) or the owl lost a life (the rightmost one pops and fades). */
    private onBossLives ({ hp, hits = 0 }: { hp: number; hits?: number }): void
    {
        this.renderPips(hp, hits);
        const pop = HUD.LIVES_POP;
        this.bossIcons.forEach((owl, i) => {
            const was = i < this.bossLives, now = i < hp;
            if (was === now) return;
            this.tweens.killTweensOf(owl);
            if (now) {
                owl.setVisible(true).setAlpha(1).setScale(pop.SCALE * OWL_BOSS.HUD_SCALE);
                this.tweens.add({ targets: owl, scale: OWL_BOSS.HUD_SCALE, duration: pop.MS, ease: 'Back.easeOut' });
            } else {
                this.tweens.add({ targets: owl, scale: pop.SCALE * OWL_BOSS.HUD_SCALE, alpha: 0, duration: pop.MS, ease: 'Quad.easeOut', onComplete: () => owl.setVisible(false).setScale(OWL_BOSS.HUD_SCALE).setAlpha(1) });
            }
        });
        this.bossLives = hp;
    }

    private onBossDefeat (): void
    {
        this.onBossLives({ hp: 0 });
    }

    /** The pips under the icon of the life it is on (the rightmost shown): lit = hits still to land. */
    private renderPips (hp: number, hits: number): void
    {
        const P = OWL_BOSS.HUD_PIP, owl = this.bossIcons[hp - 1];
        this.bossHitsShown = hp > 0 ? hits : 0;
        this.bossPips.forEach((pip, i) => {
            pip.setVisible(hp > 0);
            if (!owl) return;
            pip.setX(Math.round(owl.x + (i - (this.bossPips.length - 1) / 2) * (P.SIZE + P.GAP))).setAlpha(i < this.bossPips.length - hits ? 1 : P.DIM_ALPHA);
        });
    }

    /** The cat died: the icons go (they come back with the next fight). */
    private onBossGone (): void
    {
        this.bossIcons.forEach(owl => { this.tweens.killTweensOf(owl); owl.setVisible(false).setScale(OWL_BOSS.HUD_SCALE).setAlpha(1); });
        this.bossLives = 0;
        this.renderPips(0, 0);
    }

    /** A lost head pops and fades out (the rightmost one), a gained head pops in. */
    private onLives ({ lives }: { lives: number }): void
    {
        if (state.endless) return;         // one head and ∞ all along
        const pop = HUD.LIVES_POP;
        for (let i = 0; i < this.lifeIcons.length; i++) {
            const head = this.lifeIcons[i];
            const was = i < this.shown, now = i < lives;
            if (was === now) continue;
            this.tweens.killTweensOf(head);
            if (now) {
                head.setVisible(true).setAlpha(1).setScale(pop.SCALE);
                this.tweens.add({ targets: head, scale: 1, duration: pop.MS, ease: 'Back.easeOut' });
            } else {
                this.tweens.add({
                    targets: head, scale: pop.SCALE, alpha: 0, duration: pop.MS, ease: 'Quad.easeOut',
                    onComplete: () => head.setVisible(false).setScale(1).setAlpha(1)
                });
            }
        }
        this.shown = lives;
    }

    private onCoin (): void
    {
        this.renderCoins();
        this.tweens.killTweensOf(this.icon);
        this.icon.setScale(JUICE.COIN.hudPopScale);
        this.tweens.add({
            targets: this.icon,
            scale: 1,
            duration: JUICE.COIN.hudPopMs,
            ease: 'Back.easeOut'
        });
    }

    private onMeow ({ cooldownMs }: { cooldownMs: number }): void
    {
        this.meowReady = false;
        this.meowLabel.setAlpha(HUD.MEOW_BAR.COOLING_ALPHA);
        this.tweens.killTweensOf(this.meowBar);
        this.meowBar.setScale(0, 1);
        this.tweens.add({
            targets: this.meowBar,
            scaleX: 1,
            duration: cooldownMs,
            onComplete: () => {
                this.meowReady = true;
                this.meowLabel.setAlpha(1);
            }
        });
    }

    private renderCoins (): void
    {
        this.coinsText.setText(`${state.totalPoints}`);     // feather points of the whole run
    }
}
