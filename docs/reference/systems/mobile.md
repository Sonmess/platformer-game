# Mobile: touch controls, tapping, touch mode, visible area, install cards, production build

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Touch controls (M9): the `Touch` scene (last in the scene list, launched by Preload, runs always) shows the cross and
  buttons (`TOUCH.LAYOUT`, game px) on a touch screen while `Game` or `River` is active (paused: only pause; on the boat,
  `mode` 'boat', the cross only steers sideways and there are no claws) and writes the held keys
  into `touchHeld` (Input merges it like `virtualKeys`; the cross's up only climbs, never jumps). Pure logic
  `src/core/touch.ts`; test API `touch` ({ visible, held }); `tests/e2e/touch.spec.ts` uses an emulated phone
  (`hasTouch`, `isMobile`) and CDP `Input.dispatchTouchEvent` for multi-finger touches.

- Tapping (M9 step 3): `src/systems/tap.ts` — `onTap(scene, obj, name, fn)` (works for touch and mouse; only while shown),
  `tapButton()` (a label on a panel), `touchScreen()`; on a touch screen Pause / LevelComplete / GameOver show buttons and
  the hints speak of tapping (`*_TOUCH` / `*_BUTTON` texts). Title taps go through `TitleMenu` as the keys they stand
  for (`Title.tap()`); fixed zones over the menu items. Test API `taps` = centres by scene and name; `tap.spec.ts`
  taps them with `page.touchscreen.tap`. The Touch scene also counts quick taps (down and up within one frame).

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
