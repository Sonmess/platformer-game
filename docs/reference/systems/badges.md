# Badges and rewards (M18)

Plan and decisions: `docs/gameplan.md` "Milestone 18 — „Odznaky“", ADR `docs/decisions/0024-rozsah-m18-odznaky.md`.
Naming: **Odznaky / Badges**; a skin tied to a badge is its **Odmena / Reward**; the cats page is **Odmeny / Rewards**.

## The badges

`BADGE_IDS` (`src/core/badges.ts`) is the list order (screen order, frame order of `badges.png`):

| id | Earned by (`badgesFor`) | Reward |
|---|---|---|
| `bear-clean` / `sled-clean` | `level:complete` with `deaths === 0` in a level of `BADGES.RULES.cleanLevels` (bear → bear-clean, the chase, the cave until 2026-12-20; sled → sled-clean) | ginger / — |
| `home-easy` / `home-normal` / `home-hard` | `home:door-shut`; `state.difficulty` (the run's easiest) gives its badge **and the easier ones** | brown / siamese / white |
| `first-fish` | `treasure:collect` | |
| `all-fish` | `treasure:collect` when every fish of the game is saved (`fishIds()` reads the platform maps: 8) | |
| `nine-lives` | `lives:change` with `lives >= LIVES.MAX` | |
| `river-splash` | `player:die` while `state.level` is `BADGES.RULES.splashLevel` ('river') | |
| `feathers-100` / `feathers-1001` | `coin:collect` with `state.totalPoints` (this run) ≥ `featherPoints` 100 / `allFeatherPoints` 1001 (the whole game has 1111 on every difficulty, measured 2026-12-24 (1037 on 2026-12-20; feathers being added, see the levels' "Added feathers" lists): re-measure when feathers move, the badge must stay reachable) | |

Story difficulty (2026-12-23): when the snapshot's `difficulty` (`state.difficulty`, the run's easiest) is story,
`badgesFor` drops `BADGES.RULES.notOnStory` (bear-clean, sled-clean, home-*, nine-lives, feathers-1001: the skill ones);
first-fish, all-fish, river-splash and feathers-100 stay. `HOME` has no story entry either. Unit test in `badges.test.ts`,
e2e in `storymode.spec.ts`.

Titles and descriptions: `texts.ts` `badges.LIST` (sk + en). **They are placeholders**: the user writes the real (funny)
ones. A popup title wraps when wider than ~104 px of 16px text.

## Code

- `src/core/badges.ts` (pure, `tests/unit/badges.test.ts`): `badgesFor`, `BadgeBook`, `loadBadges` / `saveBadges`
  (`lost-cat:badges` = `{ v: 1, got: [...] }`; unknown ids dropped; nothing stored = `null`), `retroBadges` (fish found
  before badges existed: granted silently when the key is absent), `fishIds`, `unlockedSkins`, `badgeFor`.
- `src/systems/Badges.ts`: `badges`, one for the game, `start()`ed by Preload. Listens to the bus only (`BADGE_EVENTS`),
  snapshots `state`, saves, emits **`badge:unlock` `{ id }`** per new badge. `grant()` / `clear()` (Title's clear progress).
- `src/scenes/Toast.ts`: the popup. Launched by Preload, always running (scene list: before `Touch`). Queue; one at a
  time at `TOAST.X/Y` (6, 60), width ≤ `TOAST.MAX_W` (156: the results screen's free left column), in 250 ms / hold 2600 /
  out 250 (`delta`-timed). **Waits** while `state.inCutscene` or a scene in `TOAST.WAIT_IN` is active (Title, Ending,
  Pause). Tap target `Toast.badge` closes it. Plays `AUDIO.SFX.BADGE` through `playSfx()` (`src/systems/Audio.ts`: sfx
  volume + `sfxLog`).
- Art: `badges.png` (11 × 20×20 medals, frames in `BADGE_IDS` order, `tools/sprites.mjs` `BADGES`; rims bronze/silver/gold for the three endings).
  Sound: `badge` in `tools/sfx.mjs` (trill E6↔F♯6, then a B5→E6 bell).
- Menu: `MENU_ITEMS` play · controls · settings · **badges** · about. `BadgesMenu` (`src/core/menu.ts`, pages
  `BADGE_PAGES` badges | rewards, ← → pages, ↑ ↓ rows, Enter on rewards = `{ kind: 'wear', index }`; the badges page
  shows `TITLE.BADGES.LIST.SHOWN` rows from `top` (the cats `REWARDS.SHOWN`; the arrows move to the open list): moving out of view scrolls just enough, `scrollBy()` (wheel, drag,
  the arrows `badges-up` / `badges-down`) keeps the chosen row in view). Drawn by
  `src/systems/BadgesPanel.ts` (`TITLE.BADGES` layout: one column of medal + title on the left, the chosen one's title,
  description and reward wrapped on the right; cats with their status under the name). `badges.spec` checks the columns
  stay apart and inside, in sk and en: long titles are the risk). Not in the pause.

## Skins

- **Rainbow cat** (2026-12-20, reward of `all-fish`): a recolour like the others plus, in platform levels only, a trail:
  `src/core/rainbow.ts` (pure, `tests/unit/rainbow.test.ts`: `Trail`, `trailing`, `bandOffset`, `trailAlpha`) and
  `src/systems/RainbowTrail.ts` (Game creates it in `create()` when `wornSkin()` is rainbow; Graphics just behind the
  cat sprite, redrawn on POST_UPDATE after the sprite is placed; cleared while dying or hidden). `RAINBOW_TRAIL` holds
  the colours and sizes. Test API `badges.trail` = its points (null: no trail in this scene). Not in River / Chase.
- `src/core/skins.ts` (pure, `tests/unit/skins.test.ts`): `SKIN_IDS` grey · ginger · brown · siamese · tuxedo · rainbow (tuxedo replaced white 2026-12-20; a saved 'white' loads as grey),
  `CatColors`, `colorMap`, `recolor` (exact RGB swaps, alpha kept). Colours: `SKINS` in constants.
- **`SKINS.grey` must equal the tools' cat palette** (`sprites.mjs` PALETTE g d w p e, `chase.mjs` FUR, `river.mjs`
  FUR w = `boatChest`); the unit test reads the tools. Changing the cat's colours in a tool needs the same change here.
- `src/systems/skins.ts`: `applySkin(textures, skin)` redraws every texture of `catTextureKeys()` (all `ASSETS.CAT`
  sheets incl. `cat-head`, `portrait-cat`, `chase-cat`, `river-boat`) from the kept original onto a canvas and calls
  `source.updateSource(canvas)` (same size: frames stay valid; sprites change at once). The logo's cat and page icons
  stay grey. `makeSkinPreviews()` makes `skin-preview-<id>` (first idle frame) for the Rewards page. `wearSkin()` checks
  `wearable()` (grey + rewards of earned badges), saves `playerSettings.skin`, applies.
- Preload: `badges.start()` → `makeSkinPreviews()` → `applySkin(chosenSkin())` (a saved skin whose badge is gone = grey).
- Clear progress (Title): `clearProgress` + `badges.clear()` + skin back to grey (settings saved only if it changed).
- Contrast check of the skins against all nine levels (2026-12-20): gameplan M18 table. Dark cats failed; not used.

## Test API

- `getState().badges`: `{ got, skin, queue, toast: { id, phase 'in'|'hold'|'out', lines, x, y, width, height } | null }`.
- `getState().title.badges`: `{ page, row, top, lines }` while the Badges screen is open (`lines`: only rows in view). `settings.skin`.
- Dev: `grantBadge(ids)` (saved + announced like the game does), `clearBadges()`. URL `?badges=all` (Preload,
  `DEV_TOOLS.BADGES_PARAM`): every badge earned quietly and saved (stays after; clear progress takes it back);
  combines with `?play`.
- Tap targets: `Title.badges` (menu item), `badges-badges` / `badges-rewards` (page names), `badge-<id>`, `skin-<id>`,
  `Toast.badge`.
- Spec: `tests/e2e/badges.spec.ts` (rules, storage, popup queue / waits / fit in sk + en, results-screen overlap,
  the screen, wearing, pixel checks of the cat textures, touch).

## Gotchas

- Building a level right after the title can keep the page busy for seconds in headless runs: a popup can come and
  go meanwhile (the title-wait test checks the queue and `sfxLog`, not the visible popup).
- `texts()` in the test API includes the Toast scene: a spec that earns a badge (first fish, a river death) has a
  popup on screen for ~3 s.
- The Pixelify font draws the English "fi" as a ligature that reads like "A" (pre-existing, game-wide: "Golden fish",
  "firefly"); badge texts are affected too until that is solved.
