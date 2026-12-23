# Menus and languages: the title menu and Settings, the pause menu, Slovak / English

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Languages (M10): every text the player sees is in `src/config/texts.ts` (`TEXTS.sk`, `TEXTS.en`; `en` has the type of
  `sk`, so a missing text fails the build; a unit test compares the shapes). Constants expose them through getters
  (`TITLE.TEXT`, `PAUSE.TEXT`, `RESULTS.TEXT`, `GAME_OVER.TEXT`, `ENDING.TEXT`, `HUD.MEOW_LABEL`, `ORIENTATION.TEXT`,
  `LevelDef.name`) that read `playerSettings.language`; never hard-code a player-facing string elsewhere, and add every new
  text in both languages. First visit: `languageFor(navigator.languages)` (sk/cs → sk, else en). Playwright runs with
  `locale: 'sk-SK'`, so specs compare with the Slovak texts; English specs use `test.use({ locale: 'en-US' })` + `TEXTS.en`.
  Difficulty values (`TITLE.TEXT.DIFFICULTIES`): príbeh / story (2026-12-23) · ľahká · normálna · ťažká, the arrows wrap
  (`levels-and-runs.md`). Switching (step 2): Settings row `language` (SETTINGS_ROWS: music · sfx · touch · language · difficulty · stats · clear · back) and the title's
  "SK | EN" (`TITLE.LANGUAGE`, taps `language-sk` / `language-en`) call `setLanguage()` (src/systems/language.ts: saves,
  `syncPage()` = `<html lang>`, tab title `pageTitle`, the phone overlay text, then emits `language:change`) and restart the Title.
  In the pause too (2026-12-18, row `language` of `PAUSE_SETTINGS_ROWS`): the Pause restarts on that row, and the scenes
  that stay up re-text themselves on `language:change`: the Hud (the meow label, `hud.meowLabel` in the test API) and the
  Touch scene (it runs all along: "Preskočiť" is made again, `touch.skipText`). Game / River / Chase show no words of their
  own (the level name and hints are on the results, drawn later), so they need nothing; a dialogue line being typed
  finishes in the old language, the next one is in the new (`CUTSCENE.TEXT` is a getter; a pause mid-scene happens only
  by turning the phone upright). A new text shown inside a level must listen to `language:change` too.
  Fit check (step 3): test API `texts()` (every visible text on screen with its box in game px);
  `tests/e2e/language.spec.ts` walks every screen for sk/en × computer/phone and fails on a text sticking out.
  The page (step 4): `index.html` is English (`lang="en"`, title 50–60 chars, description 120–160, og/twitter the same,
  `og:locale` en_US + alternate sk_SK) for search engines and link cards; `syncPage()` switches lang/title at runtime.
  `tests/prod/build.spec.ts` checks the raw HTML. README is in English since 2026-12-18 (its "About the game" is the blurb for itch.io and sharing; screenshots in
  `docs/images/` from `node tools/readme-shots.mjs`); the Slovak game description is `docs/hra.md`.

- Title menu (M8): `TitleMenu` in `src/core/menu.ts` (pure, unit-tested; main menu Play/Continue · Controls · Settings,
  screens `controls` / `settings` drawn as containers in `Title`). `handle()` applies every key pressed in a frame in
  order (move, level, confirm). Input has `upPressed` / `downPressed` edges. Events `menu:move` / `menu:select` (sfx);
  test API `title.menu` ({ screen, item }), `title.screenLines` (texts of the open screen); `title.promptVisible` = the
  blinking pointer. Controls rows and the cats acting them out: `TITLE.CONTROLS`, `TITLE.TEXT.CONTROLS`. Settings
  (`SettingsMenu` in menu.ts: rows music · sfx · touch · language · difficulty · stats (M17, `systems/analytics.md`) · clear · back, a Yes/No question before clearing): `src/core/settings.ts`
  (pure; `playerSettings` = volume steps 0..`SETTINGS.STEPS`, loaded in `Preload`, saved under `SETTINGS.STORAGE_KEY`;
  `clearProgress()` removes the progress keys only). `Music.volume()` and `SoundEffects.play()` multiply by them
  (`music.refresh()` after a change). Test API `settings`, `title.settings`. The menu screens' rows are lowercase (carons on
  16px capitals). The title's background (step 4): a `Parallax` (`ownSky`) and a ground strip
  per platform level, `backdropAt()` (src/core/backdrop.ts) picks the current one and the one fading in over it
  (`setDepthBase()` / `setOpacity()`, `TITLE.BACKDROP`); grounds sit below every text. Test API `title.backdrop`.
  The logo (2026-12-15) in place of the name: the game is "Zatúlaná mačka" in Slovak, "Lost Cat" in English (Slovak
  `NAME` and `pageTitle` too; index.html, the manifest and the home-screen icon's label
  (`apple-mobile-web-app-title`) stay "Lost Cat", so the iPhone hint's step 3 names no icon). `node tools/logo.mjs` draws
  `public/assets/own/logo/logo-sk|en.png` (two words of cell-built pixel letters: a small blue one, like the bird, over a big one from the cat's grey to white),
  `logo/cat.png` (the cat sitting, facing left, its tail down the letter; frames sit · blink · tailOut · tailUp · meow · lickA · lickB) and writes
  `src/config/logoArt.ts` (sizes and the cat's / bird's feet spots; a TS module because Playwright loads the constants in
  Node, which rejects a plain JSON import) → `ASSETS.LOGO`. `src/systems/Logo.ts` (`Logo`, shared by Title and Ending):
  `Logo.place()` centres the language's letters (lower when the bird would rise over `BIRD_TOP`), the game's `bird` sheet
  and the logo cat on them; `update(ms)` poses both: `logoArrival()` (src/core/logo.ts, pure, reuses `BirdFlight`'s
  curve) flies the bird in (away → arriving, anim `BIRD_FLY` → perched), then `logoPose()` runs the loops
  (`TITLE.LOGO.CAT` / `BIRD` keys, `CYCLE_MS`) from the landing. `Title.createLogo()` (`TITLE.LOGO.TOP` / `BIRD_TOP`):
  the first title since the page loaded has the bird fly in (`TITLE.LOGO.ARRIVAL`, from off the screen top left; a
  module flag), a restarted one (language switch, back from a level) has it sitting. Hidden with the menu. The Ending
  (2026-12-18): when the credits come the title fades with the summary, the logo fades in over the credits' column
  (`ENDING.LOGO`, its own `ARRIVAL`), the credits rise to `ENDING.CREDITS_Y` under it (no name line in `CREDITS`). Test API
  `title.logo` and `ending.logo` ({ key, x, y, width, height (the box round letters, cat and bird, wherever it flies),
  visible, cat, bird, birdPhase }); `language.spec` checks both (once perched) are on screen and clear of every text of
  their scene; `title.spec` the flight, `home.spec` the ending's; `tests/unit/logo.test.ts`. Specs that use real keys wait
  ~60 ms between presses when the order matters. Play is the default item, so Enter on the title still starts the game.

- About (2026-12-18): the main menu's last item (Play/Continue · Controls · Settings · Badges · About since M18;
  `TITLE.MENU.ABOUT_Y`), so "up from Play" lands on About, up twice on Badges, up three times on Settings. Badges (M18):
  `BadgesMenu` / `src/systems/BadgesPanel.ts`, see `badges.md`. `AboutMenu` in `src/core/menu.ts`
  (pure; `ABOUT_PAGES` author · contact · making · changes; ← → turn the pages, wrapping; back closes; on Contact ↑ ↓ choose
  a link and confirm gives `{ kind: 'link', index }`; elsewhere ↑ ↓ scroll `TITLE.ABOUT.SCROLL_STEP` px within
  `setMaxScroll()`; `reset()` on every opening). Drawn by `src/systems/AboutPanel.ts` into `createScreen()`'s container:
  the page names under the heading (taps `about-<page>`), each page's paragraphs wrapped into one Text per line (`## ` =
  subheading), lines not wholly inside `TITLE.ABOUT.BODY` hidden (no masks), scroll arrows (taps `scroll-up` /
  `scroll-down`, shown only when there is more), a swipe or mouse drag over the body and the wheel scroll too; footer =
  hint (left) + `version` (right). Author: `TITLE.ABOUT.PHOTO` frame with
  Luna's photo (`public/assets/about/luna.jpg`, 736 px, since 2026-12-22): `src/systems/SharpImage.ts` lays an HTML
  `<img id="about-photo">` over the canvas (a photo drawn in 480 × 270 turns to coarse pixels), follows the canvas each
  frame (resize, full screen) and is fetched at the first opening; under it the frame holds the cat head and "Luna" and `title.ABOUT.AUTHOR` (the author's own words). Contact:
  `TITLE.ABOUT.LINKS` (ids facebook · instagram · github · repo; names in texts), one tap zone per row (`link-<id>`).
  Links open with `openLink()` = `window.open(url, '_blank', 'noopener,noreferrer')` from inside a user gesture: a tap
  runs in Phaser's pointer handler (Phaser handles DOM input events synchronously), and Enter / R on Contact is caught in
  `Title`'s own `keydown` listener (`confirmLinkByKey`); the confirm the next frame's `Input.read()` sees from that
  press is dropped (`confirmedByKey`), so one press opens one tab. Changes: `src/config/changelog.ts` (`CHANGELOG`, newest
  first, `{ version, date, sk, en }`; `GAME_VERSION` = the newest); `tests/unit/about.test.ts` checks the order, both
  languages and that `package.json` `version` matches. Test API `title.about` ({ page, item (link id on Contact, else
  null), link, scroll, maxScroll, lines (texts of the page in view, bullets left out), version }, null while the screen is
  closed). Specs: `title.spec` (pages, link by Enter and by the test API's confirm with `window.open` stubbed, scroll),
  `tap.spec` (page names, a link, arrows, a CDP touch swipe), `language.spec` (every page at the top and the end, footer
  clear). Font: the capital C is our own since 2026-12-19 (Pixelify's read like "0"), so "Claude Code" reads right.

- Pause: `Game` launches the `Pause` overlay and pauses itself (physics, timers, tweens, anims and particles
  freeze; the camera follow still runs in `preRender`). Any scene that opens on a key press calls
  `Input.reset()` so a still-held key is not read as a new press; `Game` does the same on `RESUME`.
  `getState()` keeps reading the level while it is paused (`paused: true`, `scene: 'Pause'`). The pause also
  pauses `Hud` (its tweens, e.g. the meow refill bar, run on the Hud clock).
  The pause menu (2026-12-12): every level scene launches `Pause` with `{ level: sceneKey }` (`Pause.init` drops the data
  after use); `PauseMenu` in `src/core/menu.ts` (pure; `PAUSE_ITEMS` resume · controls · settings · restart · quit; Esc/P resume
  from the menu and go back from a screen, Q quits from any screen, M mutes). Restart (2026-12-22, after a playtest: stuck
  in a wall, the title was the only way out and lost the run): screen `restart` asks `PAUSE.TEXT.RESTART_ASK` /
  `RESTART_DETAIL` with Yes left / No right (`PauseMenu.yes`, No first; ←/→, Enter answers, Esc/P = No; layout `PAUSE.ASK`;
  taps `restart-yes` / `restart-no`, buttons on a touch screen); Yes = `Pause.restart()`: `level:restart`, stop Hud and the
  level, `startLevel(…, 'replay')` (lives and run points as the level began, no story scene or opening; every kind of level).
  Test API `pause.yes`; specs `tests/e2e/restart.spec.ts` (incl. 3× restart = the same start). Controls = the rows of the level's kind
  (`Pause.kind` platform | boat | run): a platform level shows `TITLE.TEXT.CONTROLS` without the row tagged `boat`, the
  boat / the bear's run show `PAUSE.TEXT.CONTROLS_BOAT|RUN` (+ `_TOUCH`) plus the title's rows tagged `common`. Settings
  = `SettingsMenu(PAUSE_SETTINGS_ROWS)` (music · sfx · touch · language · difficulty · stats · back; no clearing); a change
  applies at once (`setVolume()` → `music.refresh()`, still ducked) and is saved; a touch mode or language switch
  restarts the pause on that row (`settingsRow`; the language also emits `language:change`, see Languages); a difficulty
  change counts from the next new game or retry (see Lives). The screens are drawn by `src/systems/MenuScreens.ts` (`createScreen()`, `ControlsPanel`,
  `SettingsPanel`), shared with the Title; the pause's panel is `PAUSE.SCREEN` ("back" left of the touch pause button).
  On a touch screen the items are `tapButton`s (keys: texts with the blinking pointer plus click zones); taps by name in
  `taps.Pause` (`resume`, `controls`, `settings`, `quit`, `settings-<row>`, `bar-music`, `back-<heading>` …). Menu sounds
  come from the paused level's `SoundEffects` (Pause makes none). Test API `pause` ({ screen, item, settingsRow, kind,
  screenLines }); `paused` covers Chase too. `tests/e2e/pausemenu.spec.ts`, `tests/unit/menu.test.ts`.
