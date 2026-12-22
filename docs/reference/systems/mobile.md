# Mobile: touch controls, tapping, touch mode, visible area, install cards, production build

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Touch controls (M9): the `Touch` scene (last in the scene list, launched by Preload, runs always) shows the cross and
  buttons (`TOUCH.LAYOUT`, game px) on a touch screen while `Game` or `River` is active (paused: only pause; on the boat,
  `mode` 'boat', the cross only steers sideways and there are no claws) and writes the held keys
  into `touchHeld` (Input merges it like `virtualKeys`; the cross's up only climbs, never jumps). Pure logic
  `src/core/touch.ts`; test API `touch` ({ visible, held }); `tests/e2e/touch.spec.ts` uses an emulated phone
  (`hasTouch`, `isMobile`) and CDP `Input.dispatchTouchEvent` for multi-finger touches.
  M19 step 1 (2026-12-21, ADR 0025): the buttons are no longer drawn in the game's canvas. `src/systems/TouchLayer.ts`
  adds a 2D canvas `#touch-layer` next to the game canvas, over the whole of its parent element (appended after the game
  canvas — specs take `document.querySelector('canvas')` as the game). Full screen: Phaser (no `fullscreenTarget` set)
  moves the canvas into a div of its own and makes only that one full screen, so the layer follows the canvas's parent on
  every `measure()` (bug found on a real phone 2026-12-21: buttons worked but were unseen; headless never goes full
  screen, `touch.spec` replays the move with `scale.getFullscreenTarget()` / `removeFullscreenTarget()`). Drawn at the
  screen's pixel ratio, `pointer-events: none`. Fingers come from window pointer events (touch, and the mouse with its
  button down for "always"), converted to game px; in the black bars beside a 16:9 game they fall outside 0..480, and
  `TOUCH.LAYOUT` may put buttons there. The Touch scene keeps the logic (modes, pause, `touchHeld`, test API) and draws
  through `layer.begin()` (a 2D context in game px); little scenes (the skip icon, tap = Enter) still use Phaser input.
  M19 step 2: the layout is `touchLayout(TOUCH.SPEC, screen)` (pure, `src/core/touchLayout.ts`; `TOUCH.LAYOUT` is gone):
  sizes and edge margins in CSS px, the cross by the screen's bottom-left corner, the jump by the bottom-right one, meow
  and claw round the jump at fixed angles; the pause stays in game px (`TOUCH.SPEC.pause`). The Touch scene rebuilds it
  when `TouchLayer.measure()` reports a resize; icons scale by r / `TOUCH.ICON_BASE`. Test API `touch.layout` (game px)
  and `touch.layoutCss`. Specs compute it for their viewport with `touchLayout(TOUCH.SPEC, fitScreen(w, h, GAME.WIDTH,
  GAME.HEIGHT))` (Phaser rounds the canvas: compare within 1 game px). On 16:9 phones (no bars) the cross still covers
  level 1's starting cat.
  M19 step 3, vibration: `src/systems/haptics.ts` — `canVibrate()` (= `navigator.vibrate` exists and `touchScreen()`;
  desktop Chrome has `vibrate` too, iPhones never) and `buzz(ms = TOUCH.VIBRATE_MS)` (does nothing when
  `playerSettings.vibrate` is off). The Touch scene buzzes when `newlyPressed(before, buzzButtons(held, mode))`
  (src/core/touch.ts): jump, meow, claw, pause — never the cross (the sled's cross-up jumps but does not buzz), nothing in
  'scene'; holding does not repeat. Settings row `vibrate` (under `touch` and `look`, title and pause) exists only when
  `canVibrate()` at the menu's construction (`TitleMenu(about, badges, device)`, `PauseMenu(device)`,
  `settingsRows(rows, device)` in core/menu.ts, see step 4 below); with it the panels use `COMPACT`. Tap name `settings-vibrate` /
  value `vibrate-value`. `tests/e2e/vibrate.spec.ts` replaces `Navigator.prototype.vibrate` with a recorder
  (`window.__buzz`) in `addInitScript`; specs that walk Settings by keys must not count rows on a touch viewport
  (`language.spec` steps until the row it wants).
  M19 step 4, looks: `TOUCH.LOOKS` (glass / panel / outline, `TouchLookSpec`: fill, edge, icon, arm colours and
  alphas up / pressed, edge and icon widths, `pressedScale`); the player picks one in Settings: `playerSettings.touchLook`
  (`TouchLook`, `TOUCH_LOOKS`, `stepTouchLook` in core/settings.ts; default glass), row `look` (right under `touch`,
  tap names `settings-look` / `look-value`), action `{ kind: 'look', dir }` → `stepTouchLookSetting()` (MenuScreens).
  The Touch scene draws with `TOUCH.LOOKS[playerSettings.touchLook]` (part of its redraw key, so a change in the pause
  shows on the pause button at once); test API `touch.look`. Which device rows show: `deviceRows()` (systems/haptics.ts:
  look = `touchScreen()`, vibrate = `canVibrate()`) → `TitleMenu(about, badges, device)` / `PauseMenu(device)` →
  `settingsRows(rows, device)`.
  Settings as a scrolling list (2026-12-21, after "the rows are glued together"): `SettingsLayout` = FIRST_Y, STEP (22),
  SHOWN (8), ARROW_X (TITLE.SETTINGS / PAUSE.SETTINGS); `SettingsMenu` has `top`, `shown` (set by the panel),
  `maxTop`, `scrollBy()`, `follow()` (as `BadgesMenu`); the panel moves every row's parts (label, value, bar, percent,
  zones) in `render()` and hides those out of view (so the test API `taps` lists only rows in view: a spec must scroll
  or press keys to reach "back" on a phone). Arrows `settings-up` / `settings-down`, a swipe (a swipe that scrolled is
  not a tap on lifting the finger), the wheel. While "clear progress?" is asked the list hides and the question stands
  in the middle (`ASK_Y` 104). Test API `title.settings.top`, `pause.settingsTop`. `settingsscroll.spec.ts`.

- Tapping (M9 step 3): `src/systems/tap.ts` — `onTap(scene, obj, name, fn)` (works for touch and mouse; only while shown),
  `tapButton()` (a label over an invisible tap area; since M19 the screen's main one — `main` — gold on a soft light
  pill, the rest plain text, as the title's touch look; the label is the child named `label`), `touchScreen()`; on a touch screen Pause / LevelComplete / GameOver show buttons and
  the hints speak of tapping (`*_TOUCH` / `*_BUTTON` texts). M19 step 5: LevelComplete shows two buttons at cx ±
  `RESULTS.BUTTONS_DX`, replay left, next right, no title button (Esc still leads there); GameOver title left, retry
  right; `keepOnScreen()` moves a long one in to `BUTTONS_MARGIN` from the edge. Skip (`skipButton()`, tap name
  `skip`, in Story and in Touch under the dialogue box) is an icon ▶▶| on a 36×24 dark pill (`TAP.SKIP`), tap area padded;
  no text any more (the `skip` text and `touch.skipText` went). Title taps go through `TitleMenu` as the keys they stand
  for (`Title.tap()`); fixed zones over the menu items (M19, 2026-12-21: on a touch screen the items are buttons —
  `TITLE.MENU.TOUCH`: Play a big one, the level chosen only by two arrow buttons `level-left` / `level-right` beside
  its line, shown only when there is a level that way, the other four a 2 × 2 grid of zones; no pointer. Look
  `TOUCH.LOOK`, the player's pick of four proposals: Play on a soft dark pill, the arrows on dark discs, the four items
  plain text, the chosen one underlined). Test API `taps` = centres by scene and name; `tap.spec.ts`
  taps them with `page.touchscreen.tap`. The Touch scene also counts quick taps (down and up within one frame).

- Floating cross (M19 step 5b): Settings row `dpad` ("kríž", touch screens only like `look`), `playerSettings.dpad`
  'fixed' | 'float' (default since 2026-12-22, the user's wish; was 'fixed'; saved settings keep their choice). Float: a finger landing in `layout.float` (left `TOUCH.SPEC.float.zone` of the layer's
  width, below its top `top` part, not on a button: `landsInFloat`) keeps an `anchor` (Touch `fingers` map); keys from
  `dpadKeys(dx, dy, float.dead, float.sideHalf)` (side-only within 30°); `followAnchor` drags the anchor after a finger
  past `follow` CSS px. Drawn at the anchor. After the S24 playtest (2026-12-21, "twitchy"): the cross stays where it was
  last used (`Touch.floatRest`, faint, `TOUCH.FLOAT_REST_ALPHA`; back in the corner off a level or on a resize);
  `floatLanding()` gives a finger landing within `float.reuse` of it that centre (so landing right of it runs right at
  once), else a new centre in the zone; dead centre 19 CSS px, `reuse` 110 CSS px (~20 mm, second playtest). The jump
  button is 15 % bigger since then (`TOUCH.SPEC.jump.r` 39). Test API `touch.floatAt` (game px, null with no thumb on
  it). `floatdpad.spec.ts`.

- Touch mode (M9 step 4): `playerSettings.touch` 'auto' | 'always' | 'never' (Settings row; `touchControls()` in
  tap.ts is what every scene asks — buttons, tap hints, the overlay). `src/systems/orientation.ts`: an HTML overlay
  (`ORIENTATION`) when upright with touch controls on; a playing level pauses via `takePauseRequest()` (Game/River check
  it with the pause key). The title's first tap calls `goFullscreen()`. In specs, leave fullscreen
  (`document.exitFullscreen()`) before `setViewportSize`, or Chromium refuses to resize.

- Visible area (2026-12-05, after M12): no browser on an iPhone can go full screen, and Firefox there lays its bar over
  the page, so the game was cut off top and bottom. `src/systems/viewport.ts` (`fitToVisibleArea()`, called in main.ts)
  sizes and places `#app` (fixed, padded by the safe area in `public/style.css`) from `window.visualViewport` and makes
  Phaser re-measure at once (`getParentBounds()` + `refresh()`). `tests/e2e/viewport.spec.ts` fakes `visualViewport` (a
  bar over the page). Full screen on an iPhone = Add to Home Screen: `public/manifest.webmanifest` (`display:
  fullscreen`, landscape), linked from index.html; `tests/prod/build.spec.ts` checks it and its icons.
  The home screen hint (2026-12-13): the element Fullscreen API does not exist on an iPhone (Phaser's
  `fullscreen.available` is false there, so `goFullscreen()` does nothing). An iPhone in the browser (`isIPhone()` on the
  user agent, not `navigator.standalone` / `display-mode` standalone|fullscreen; pure `src/core/homeHint.ts`) gets an HTML
  card inside `#app` over the title (`src/systems/homeHint.ts`, `HOME_HINT`, texts `homeHint`): Share → Add to Home
  Screen; "Rozumiem" / Enter / Esc closes it for good (`HOME_HINT.STORAGE_KEY`, not a setting: clearing the progress
  keeps it). While it shows it swallows taps and keys, so the title behind does not move. The status bar style is
  `black-translucent` (edge to edge from the home screen; the safe-area padding keeps the game clear of the notch and
  the home bar). A home screen web app on iOS has its own storage (progress from Safari does not carry over).
  `tests/e2e/homehint.spec.ts` fakes the iPhone (`userAgent`) and the web app (`Navigator.prototype.standalone`);
  `tests/unit/homeHint.test.ts`. The friend's real-iPhone checklist: `docs/test-iphone.md` (playtested 2026-12-18: full
  width, sound and controls fine). Android install card (2026-12-18): `homeHintKind()` = 'iphone' | 'install' | null; on a
  touch screen that is not an iPhone, `beforeinstallprompt` (Chrome, Edge, Samsung Internet; never Firefox) is kept
  (`preventDefault`, so no browser bar) unless the card was closed before or on a computer; the title then shows
  "Nainštaluj si hru" (texts `installTitle` …): "Inštalovať" / Enter = `prompt()` (the browser's dialog, once), "Teraz nie"
  / Esc = close; either is remembered under the same key, `appinstalled` closes it. The offer can come late (the browser
  waits for engagement): the card comes on the title once it has arrived (`recheck`). The card has `data-kind`; specs
  dispatch a fake `beforeinstallprompt` with `prompt` / `userChoice`.

- Production build (M9 step 5): `npm run test:prod` (`playwright.prod.config.ts`, specs in `tests/prod/`, not part of
  `npm test`) builds and serves `dist/` from the sub-folder `/lost-cat/` via `vite preview --base`; no test API there, so
  it checks the page (title, icons, no errors / 404s) and plays by touch. Page icons (`public/favicon.png`,
  `public/apple-touch-icon.png`, and for the manifest `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`: Android
  installs the game as an app only with 192 and 512 px icons; build.spec checks the sizes) are drawn by `tools/sprites.mjs`. Deployment guide: `docs/nasadenie.md` (moved out of README 2026-12-18) (the game goes to Vercel,
  https://lost-cat-game.vercel.app/). Link card: Open Graph tags in `index.html` (absolute URLs to that host) + `public/og-image.png`;
  promo images in `promo/` (not deployed); both drawn from the running dev game by `node tools/promo.mjs` (since 2026-12-18:
  the dusk forest's start — cave mouth, moon — with the English logo, as the title draws it, over a tagline; per image
  `catX` moves the camera; keep the moon clear of the words; `PORT=` for another dev port).
