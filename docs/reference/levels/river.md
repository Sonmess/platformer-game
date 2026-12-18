# Level 6 — the boat ride (`river`, `level4.json` route, River scene)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Boat ride (M6, ADR 0012): `LevelDef = PlatformLevelDef | RiverLevelDef` (`kind`); `PLATFORM_LEVELS` are the Tiled
  ones, `levelScene(n)` ('Game' | 'River' | 'Chase') is what every level start uses (Title, results, game over, `?play`). Pause
  gets `{ level: sceneKey }` and resumes/stops that scene. `src/scenes/River.ts` draws the river every frame with
  Graphics from `project()` in `src/core/river.ts` (pure, unit-tested: `x` across, 0 = the middle; `z` along; `h` up;
  scale 1 at the boat); `steer()`, `keepOnRiver()`, `Hop`. Routes are JSON in `RIVER_ROUTES` (`src/levels/index.ts`,
  `level4.json`). Tuning `RIVER`. Test API: `river` (null outside the ride), `teleport(x, z)` moves the boat;
  `tests/e2e/river.spec.ts`. Level 4 is the last level, so the final screen follows it. Route `things`: rock / log (width)
  / buoy; `crashes()` + `obstacleBox()` (a hop clears only what is lower than the boat is high), `lastBuoy()` = checkpoint
  (`state.checkpoint.y` = its z). A crash (`cause: crash`) stops the boat for `RIVER.CRASH_MS`, then it comes back at the
  buoy in the middle, invulnerable; a big cat only shrinks. Test API `river.crashing`, `invulnerable`, `things`.
  Look (step 3): art from `node tools/river.mjs` (→ `public/assets/own/river/`, `RIVER.ART`); the sky is the level-3
  `dusk-sky` texture offset so its treeline sits on the horizon and its moon above `RIVER.MOON_X`. Water/banks are
  Graphics (depth `DEPTH_WATER`), sprites get depth `-z` (nearer in front) and `pixelScale()`; bank decoration comes
  from `bankDecor()` (hash, same every ride) through a pool of images; the forest rows behind the strip from
  `forestTree()` (`RIVER.FOREST`, outer rows bigger and behind). Test API `river.art`. Sound (step 4): events
  `boat:hop`/`boat:land`/`boat:crash`/`buoy:pass` (the river emits `buoy:pass`, not `checkpoint:reach`) → sfx hop, splash,
  crash, buoy; the boat song `AUDIO.RIVER_MUSIC`. Feathers (step 5): route things `feather` (value), `reaches()`, picked
  ones in `River.collected` (kept through crashes), same `state.collect()` / `coin:collect` as the platformers.
  Waterfall (step 5b): route `falls: { z, drop }`; `waterLevel()` / `driftSpeed()` / `Plunge`; projections use
  `rel(z, h)` = water level + h - `camLevel` (the view follows the boat's level with a lag); water is drawn far to near
  (the lower water hides behind the brink); past the falls nothing above it is drawn (`aboveBehind`). Events
  `boat:fall`, `boat:plunge` (camera shake in River, sfx fall/plunge). Beavers (step 6): route `beaver` (x, z, span),
  `Beaver` in `src/core/beaver.ts` (pingPong across, dives via `Scare`), `meowReaches()`; River owns a meow `Cooldown` and
  emits `player:meow` (HUD bar), `beaver:dive` / `beaver:surface`. Test API `river.beavers`. Currents / whirlpools
  (step 7): route `current` (z, length, dir) and `whirlpool` (x, z, radius); `waterPush()` adds to the steering,
  `inWhirlEye()` is a crash; drawn in `drawFlow()` (Graphics, no sprites); `whirl:enter`; test API `river.push`.
  Level 4 route (step 8): 15000 px, falls at 6000, buoys 1800/4000/6300/9500/12500, yarn (`yarn` thing → `River.big`,
  boat drawn × `RIVER.BIG_SCALE`) at 6550; stretches: rocks → logs → currents + first beaver → (falls) fast water →
  whirlpools → finale. `route.spec.ts` "level 4" sails it buoy to buoy with `__bot.sail(toZ)` (clearest lane, hops logs
  in its lane, meows at beavers); keep every stretch sailable by it. The ride starts moored (`RIVER.CAST_OFF`: post +
  rope + the start jetty, `castOffFactor()`, `boat:cast-off`); any `teleport` skips it, so river specs teleport to z 0 in
  `beforeEach` (the cast-off has its own test). Beavers are drawn × `BEAVER.DRAW_SCALE`. The boat lantern's flicker is drawn over the sprite
  (`RIVER.LANTERN`, `drawLantern()`). Shore animals (step 8c): route `shore` (animal, side, z) → `ShoreVisit` in
  `src/core/shore.ts` (hidden/coming/acting/leaving/gone; trigger = `TRIGGER_S` × the drift speed there), drawn in
  `placeShore()`, `shore:act`; test API `river.shore`. Animals: hedgehog, beaver (`LEAVE_TO` < 0: leaps into the
  water, `shore:splash`), deer (`RIVER.SHORE.*`). Owls (route `owl`, `owlLook()`, `owl:hoot`) and fireflies
  (`drawFireflies()`, denser where `busyZ` has nothing near) — step 8e.
