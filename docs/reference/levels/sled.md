# Level 8 — the sled ride (`sled`, `sled.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

Milestone 16 (2026-12-13, ADR 0022): the sled ride down the hill, level 8 between the hill and the dawn, side view, snow turning into the forest.

(`id` 'sled', map `src/levels/sled.json` from `node tools/sled-map.mjs`, the real map since step 11: 564 × 149, sections
A–E, checkpoints cols 112, 247, 335, 443, goal 560; ground only 16 rows deep; the fork in C: a jump anywhere on the kicker
at cols 270–273 = the upper path (snow ledges, two tiles thick) through the snowdrift (a `secret`, its fish `sled:0`);
`route.spec` "level 8 (the sled)" with `__bot.ride(toX, { fork })`; landmarks `SLED_FORK`; sled.spec reads its spots from
the tiles; `PROGRESS.INSERTED` version 5 at 8;
`route.spec` group "level 9" = the dawn). Slopes (step 2): tile style `sled` (tools/tiles.mjs) has slope tiles,
gids 78–91, profiles in `SLOPE.PROFILES` (a unit test compares `tiles/sled.json`); `src/core/slope.ts` `surfaceAt()` / `slopeAt()`;
`Game.slopeGrid` for `PlatformLevelDef.sled`; test API `surfaceAt`; G draws the surface; the sled map has no decor layer
(Game skips a missing one). The ride (step 3): pure `src/core/sled.ts` (`Sled`, fixed 1/120 s steps; feel as outcomes `SLED_FEEL` →
`SLED` via `deriveSled()`); `Player.board(grid)` / `dismount()` (the sled moves the body, the ground collider skips it), Game boards the
cat at the start and after each respawn; `CameraRig` leads by the sled's speed (`SLED.CAMERA`); events `sled:board|takeoff|land|brake`;
test API `sled`, `camera.leadX`; `tests/e2e/sled.spec.ts`. Jump, duck, crashes (step 4): jump 2 tiles (buffer + coyote), ↓ ducks; Tiled
rectangles `sled-rock` / `stump` / `log` (jump), `branch` (duck), `bump` (stumble) → `Game.sledThings` (`sledMeets()`); a thing or a wall
faster than `SLED.CRASH_SPEED` = `killPlayer('crash')`; test API `setSledThings()`, `sled.things`; landmarks `SLED_THINGS`; sled.spec's
in-page `rider()` jumps and ducks. Put things before a checkpoint, never right after (a respawned sled only creeps). Meow, claw, touch (step 5):
riding ignores the claw key; `levelIsSled()` / `levelHasClaw()`; Touch mode 'sled' (`keysForMode()` in touch.ts: no claw, the cross's up
jumps); Pause kind 'sled' (`PAUSE.TEXT.CONTROLS_SLED` / `_TOUCH`). Surfaces and snow (step 6): Tiled `surface` (property `kind`
ice | powder | grass | needles | mud; `SLED_FEEL.surfaces` as coast distance + brake time → `SLED.SURFACES`), `Sled.surface`,
`sled:surface`; Tiled point `snow-cap` → `src/entities/SnowCap.ts` over pure `src/core/snowcap.ts` (one timeline; set off so a sled
coasting on, `Sled.coastAx`, meets the pile halfway; a hit = stumble kind 'snow'); test API `setSledSurfaces()`, `setSnowCaps()`;
landmarks `SLED_SURFACES`, `SNOW_CAPS`. What costs speed never comes right before a thing to jump or the kicker. Animals (step 7): Tiled point `crosser`
(property `kind` hare | deer) → `src/entities/Crosser.ts` over pure `src/core/crosser.ts` (runs out `CROSSER.TRIGGER_S` before the sled,
stands; a meow within `HEAR_PX` ahead sends it off via Game's `onMeow`, riding into it = `crashSled(kind)`; back after a respawn); events
`crosser:enter|flee`; test API `sled.crossers`, `setCrossers()`; landmarks `CROSSERS`; sled.spec's `rider()` meows by default, and specs that
clear the track for their own set-up call `setCrossers([])` too. The look (step 8): tile style `sled` = three bands (snow,
melting snow, forest floor), each a whole 7 × 13 set (`TILE_BANDS.TILES` = 91 gids apart; `banded()` shifts `SLOPE.PROFILES`
and `groundVariants(def)` by `PlatformLevelDef.tileBands`; sled-map.mjs picks the band by column); `cat-sled.png` (6 frames,
anims `CAT_SLED*`) + the sled image (`SLED_ART`, art of the track / caps / animals from `node tools/sled.mjs`, keys
`sledArtKey()`; the `branch` to duck under is a spruce bowed over the track by snow since 2026-12-18 — crown `bowed` in front
of the cat over the rectangle, as tall as it (higher than a jump), its bottom at the rectangle's bottom; trunk `bowed-trunk`
behind the track on the ground; anchors `SLED_ART.BRANCH`; the thin bough before it looked jumpable); `SLED_PARALLAX`: a layer's `fade` { from, to, out? } (`fadeAlpha()` in dawn.ts) blends the forest in over
the snow at the foot, the sled's progress follows x; `src/systems/SledFx.ts` (`SLED_FX`: brake spray, landing / crash
puffs, the track = pure `Trail` in src/core/trail.ts, glints; `Game.snowAt()`); test API `sled.look`;
`tests/e2e/sledlook.spec.ts`. Sound (step 9): music `AUDIO.SLED_MUSIC` (sleigh bells); Game emits `sled:swish` { speed,
snow } every `SLED.SOUND.EVERY_PX` on the ground → sfx `swish` / `rustle` × speed; `snow-land`, `brake`, `puff`, `snow-fall`,
`hare`, `hooves` (Audio maps the sled / snowcap / crosser events); sled.spec's whole ride checks the sounds heard. Story (step 10): opening `sled-find` (while it plays
the cat is on foot and `Game.parkedSled` stands at the Tiled `place` `sled-parked`; cues `SLED_STORY.CUE` push / board in
`Game.onSledCue()`; spawn col 5), scene `sled-end` in the leaf pile (cue stop: `sled:stop`, the sled stays, the cat jumps
out to `sled-out`; goal cols 132–134), Tiled `cue` `owl-far`; props `signpost` / `leaves` (`SLED_ART.PROPS`); test API
`parkedSled`; tests in `levelscenes.spec` "the sled ride".
