# Statistics (M17): anonymous play events, the queue, the dev log

> Reference for Claude (English, like `CLAUDE.md`). Index: [docs/reference/README.md](../README.md). The plan, the
> catalogue and the decisions are in Slovak: `docs/gameplan.md` (Milestone 17) and ADR 0023.

- What and why: anonymous statistics of how others play (funnel L1 → L9, where players die and leave). Decided
  2026-12-19 (ADR 0023): on by default with a Settings switch (step 4), no banner, no player id, nothing about the device
  but desktop | mobile, only the must-have events plus the golden fish; PostHog Cloud EU via `/ingest` on Vercel (step 5).
  Nothing is ever sent from the dev server or tests.
- Pure core `src/core/analytics.ts` (no Phaser; `tests/unit/analytics.test.ts`): `ANALYTICS_EVENTS` (the 12 records:
  game_start, game_leave, level_start, level_complete, death, game_over, game_over_choice, checkpoint, level_quit,
  level_restart (2026-12-22), ending, treasure), `ANALYTICS_BUS_EVENTS` (bus names as strings, like `BADGE_EVENTS`: `events.ts` needs Phaser),
  `recordFor(busEvent, payload, snapshot)`, `leaveRecord()`, `stamp()` (common props `sid` `v` `lang` `diff` `device` +
  `t` = ms since the session began; numbers rounded, strings cut to `ANALYTICS.MAX_STRING`), `AnalyticsQueue` (batches
  of `BATCH_SIZE`, due after `FLUSH_MS`, `putBack()` when a send fails, oldest dropped over `MAX_QUEUE`), `sessionId()`,
  `deviceKind()`, `PlayClock` (time the page was visible). Tuning: `ANALYTICS` in constants.
- System `src/systems/Analytics.ts` (`analytics`, one for the game; `analytics.start(game)` in `Preload.create` after the
  settings and badges, then Preload emits `game:ready`). Listens to the bus and the page (`visibilitychange` hidden →
  `game_leave` + flush with beacon; `pagehide` → `game_leave` only if none since the page was last shown; `online` →
  flush; a `CHECK_MS` interval for due batches). Snapshot from `state` + the scene manager: "in a level" = Game / River /
  Chase / LevelComplete / GameOver started and not stopped (status CREATING..SLEEPING, so `level:start` from `create()`
  counts); `scene` = the front-most running place (Pause, GameOver, LevelComplete, Ending, Story, level, Title). Section
  = by `state.checkpoint` against the `starts` that came with `level:start` (the progress section); a death's section,
  `col` and `row` (platform: tiles of the hitbox centre) or z (river / run: `player:die` y) come from the death's
  position, computed in the system (the scenes' `player:die` payload is unchanged).
- New bus events (`EV`): `game:ready` (Preload), `level:start` { entry, kind, starts } (end of Game / River / Chase
  `create()`; River now keeps `entry`), `level:quit` (Pause `quit()`, before it stops the level), `level:restart` (2026-12-22: Pause `restart()`, the same
  props as `level_quit`; the level_start after it has entry `replay`), `gameover:choice`
  { choice: 'retry' | 'title' } (GameOver).
- Sink (step 5): `AnalyticsSink` in `src/core/posthog.ts` = `send(batch): Promise<boolean>` (fetch; false = put back)
  and `beacon(batch): boolean` (page hiding). `pickSink()`: `MemorySink` in dev (counts batches; nothing ever leaves
  dev or the e2e tests); production `PostHogSink(ANALYTICS.ENDPOINT, VITE_POSTHOG_KEY, browser transport)` (endpoint
  `/ingest/batch`, no trailing slash: Vercel 404s `/ingest/batch/`, a unit test guards it) only when the build has the key (Vercel Production variable), else none and the system does not start.
  Body `posthogBody()`: `{ api_key, batch: [{ event, properties: { ...props, distinct_id: sid,
  $process_person_profile: false } }] }`, no timestamp. `outcomeOf()`: 2xx sent, 408/429/5xx retry, other 4xx dropped.
  Offline nothing is tried. Flush: hiding → all batches by beacon; otherwise one fetch at a time (`sending`); a
  failure puts the batch back in front. The dev log (`log`) is kept only in dev. `vercel.json` rewrites
  `/ingest/:path*` → `https://eu.i.posthog.com/:path*` (unit test reads it).
- Production specs: `playwright.prod.config.ts` builds with `PROD_POSTHOG_KEY` (made up), `tests/prod/analytics.spec.ts`
  catches `**/ingest/**` with `page.route` (sendBeacon is caught too): hide → one batch, catalogue properties only;
  stats off → no request; `context.setOffline` → nothing, then `online` sends. `build.spec` fulfils `/ingest` itself.
- The switch (step 4): `playerSettings.stats` (saved with the settings; `SETTINGS.DEFAULTS.stats` true, Preload makes
  the default false when `trackingRefused()` sees GPC or DNT; a saved choice wins). `stats` row in `SETTINGS_ROWS` and
  `PAUSE_SETTINGS_ROWS` (after difficulty; left / right / Enter / tap all toggle: `{ kind: 'stats' }`), drawn by
  `SettingsPanel` (`stats-value`), `toggleStats()` in MenuScreens saves and calls `analytics.refresh()` (off → queue
  cleared). Off: `add()` makes nothing, `flush()` clears; `level:start` still stores the section starts. The About page
  "making" ends with the statistics paragraph (`TEXTS.*.title.ABOUT.MAKING`; without naming PostHog since 2026-12-22, the
  author's wish). Specs that walk the Settings rows with
  arrows count it (clear progress is 6 downs from music).
- Test API `analytics`: { on, enabled, records (all made, as sent, newest last, max `DEV_LOG_MAX`), queued, batches, dropped }.
  `tests/e2e/analytics.spec.ts`: start, death (section A, col, pit), checkpoint (B), level complete, game over → retry,
  pause quit, hidden / pagehide (`Object.defineProperty(document, 'visibilityState')` + dispatch), river death (z), the
  bear's run death in a crack (z; `setChaseThings`), the cave's golden fish (`treasure`, firstTime true, then false after
  a reload: the found ids are in localStorage), the cottage door (`ending`). `treasure` comes only from Game (fish are
  only in platform levels); `ending` from `home:door-shut` while the last level is still up.
- Deployed (step 6, 2026-12-20): PostHog EU project (IP discarded, no session replay), `VITE_POSTHOG_KEY` as a Vercel
  Production variable (type Config: the `phc_` key is public); verified live (`200 {"status":"Ok"}`, Live events, a
  phone sends `device: mobile`). Custom properties show only in an event's detail, PostHog's own columns (device type,
  browser, URL) stay empty on purpose.
- Dashboards (step 7): one PostHog dashboard "Zatúlaná mačka" with 8 SQL insights; the SQL lives in `docs/vyvoj.md`
  ("Štatistiky") with `{filters}` (dashboard period / property filters). Order within a session by `t` (a batch has one
  server timestamp). Every `indexOf([...])` level list there must equal `LEVEL_ORDER` (unit test in `posthog.test.ts`):
  a new level means updating them. The death map (step 8) is deferred to `docs/backlog.md`.
- Story difficulty (2026-12-23): `diff` / `runDiff` can be `story` (no new event; the catalogue in the gameplan says so).
  The "where is it hard" insights (2a, 2b, 3, 6, 7) filter `properties.diff != 'story'`; 4 and 5 group by `diff`. The
  insights in PostHog itself must be edited by hand to match `docs/vyvoj.md`. `?story` makes `game_start` carry
  `diff: story` (Preload sets it before `analytics.start`).
