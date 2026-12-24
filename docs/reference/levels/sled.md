# Level 8 — the sled ride (`sled`, `sled.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

Milestone 16 (2026-12-13, ADR 0022): the sled ride down the hill, level 8 between the hill and the dawn, side view, snow turning into the forest.

(`id` 'sled', map `src/levels/sled.json` from `node tools/sled-map.mjs`, the real map since step 11, reworked
2026-12-19: 1086 × 304, sections A–G, checkpoints cols 119, 261, 349, 457, 637, 825 (the flags' x), goal 1081; ground only 16 rows
deep. **Reaction room after flights:** every obstacle (thing, snow cap, an animal's nearest run) stands ~0.7 s of riding
or more (`REACT_S` in the script's comments; at least 0.65 s simulated) past the farthest landing before it — worst case
of the bot, a jump at every pit's edge, the kicker alone, the forks' upper paths, from the summit and every checkpoint (the
scratchpad simulator's `audit` mode). Keep it when moving things: a fast sled flies 10+ columns off a kicker. A: an even 1:2 slope at cols 80–85 (a dip and a hump there used to stall the sled), no bump after the stump at
col 71 (its slow stumble left the sled too slow to jump the hare), a hare. B: no spruce on the ice after the first kicker (its
farthest landing is col 160); the spruce and the bump after the second kicker stand on checkpoint 2's longer flat (cols 254,
258; the farthest landing is col 243.5; on the powder slope the sled met the spruce in the air). Three forks, each
`fork()` in the map script, each starting right after a checkpoint (C, E, F: a known speed at the kicker; after a fast
stretch the kicker's own hop hits the upper ledge's face): a jump anywhere on the kicker (the four columns before cols 288,
484, 664)
= the upper path (snow ledges, two tiles thick; `uppers` in the script; the first ledge 3 columns after the lip and 3
rows above it: simulated, without a jump the hop passes under it at any speed, a jump anywhere on the kicker lands on it;
with 4 / 2 a hop at ~200–275 px/s hit its face). Fork 1's upper path runs through the snowdrift (a
`secret`, its fish `sled:0`), fork 2's has a bowed spruce to duck under and gold feathers, fork 3's a stump and gold
feathers (both near the end of the long flat, past the upper kicker's landing); their lower paths have a hare each on the
second flat (`c2`: at full speed the kicker's hop lands near the first flat's end; a deer there, after a 1:4 slope, was too
tall to jump). F: the gauntlet, one 80-column 1:4 slope (`G` in the script; on a flat the sled slowed down too much; the sled holds
~340 px/s on it, and a jump off it still clears the rock and the hare: a branch, a rock, a hare, a branch, each past the
landing before it), then checkpoint 6's flat with a yarn ball (a power-up before the hardest part, col 818.5). G: gauntlet 2
down a 1:4 slope (`H1`: a branch, a stump, a deer, a log), a steeper slope, a pit (`PIT`: 8 columns, 1 row down: without
a jump the sled hits its far side, a jump up to 3 columns before the edge clears it), gauntlet 3 (`H2`: a rock, a branch,
a hare, a log; spaced for the ~11-column flight over the rock and the ~16 over the pit), then a steep drop onto a 3-column flat whose edge is the last pit (5 columns, the foot 4 rows lower;
no kicker: it threw the sled far past the leaves): the sled lands 1–11 tiles past the pit and the leaf pile stands 13 past
it, so the end comes quickly however the player rode. 69 feathers = 195 points (185 until 2026-12-24). `route.spec` "level 8 (the sled)" plays
A–G and the three upper paths with `__bot.ride(toX, { fork, meow, lead })`; landmarks `SLED_FORKS` (all three) and
`SLED_ANIMAL_LEAD`; sled.spec reads its spots from the tiles (`FOOT` = 7 columns into the last checkpoint's flat; the foot
by the leaves is too short for the specs that coast and stop); `PROGRESS.INSERTED` version 5 at 8;
`route.spec` group "level 9" = the dawn). Slopes (step 2): tile style `sled` (tools/tiles.mjs) has slope tiles,
gids 78–91, profiles in `SLOPE.PROFILES` (a unit test compares `tiles/sled.json`); `src/core/slope.ts` `surfaceAt()` / `slopeAt()`;
`Game.slopeGrid` for `PlatformLevelDef.sled`; test API `surfaceAt`; G draws the surface; the sled map has no decor layer
(Game skips a missing one). The ride (step 3): pure `src/core/sled.ts` (`Sled`, fixed 1/120 s steps; feel as outcomes `SLED_FEEL` →
`SLED` via `deriveSled()`); `Player.board(grid)` / `dismount()` (the sled moves the body, the ground collider skips it), Game boards the
cat at the start and after each respawn; `CameraRig` leads by the sled's speed (`SLED.CAMERA`); events `sled:board|takeoff|land|brake`;
test API `sled`, `camera.leadX`; `tests/e2e/sled.spec.ts`. Jump, duck, crashes (step 4): jump 2 tiles (buffer + coyote), ↓ ducks; Tiled
rectangles `sled-rock` / `stump` / `log` (jump), `branch` (duck), `bump` (stumble) → `Game.sledThings` (`sledMeets()`); a thing or a wall
faster than `SLED.CRASH_SPEED` = `killPlayer('crash')` (in the air, a face whose top is at most
`SLED_FEEL.ledgeAssistPx` (10) above the runners is landed on instead: the ledge assist, 2026-12-19; a "top" with ground
right above it is a tile inside the face, a wall too: 2026-12-22, a sled falling into the pit's far side landed on one and
stuck in the wall; into a pit's far side, no ground under the sled, even a big cat is down, `Game.crashSled()`; sled.spec
"into the pit's far side …"); test API `setSledThings()`, `sled.things`; landmarks `SLED_THINGS`; sled.spec's
in-page `rider()` jumps and ducks. Put things before a checkpoint, never right after (a respawned sled only creeps). Meow, claw, touch (step 5):
riding ignores the claw key; `levelIsSled()` / `levelHasClaw()`; Touch mode 'sled' (`keysForMode()` in touch.ts: no claw, the cross's up
jumps); Pause kind 'sled' (`PAUSE.TEXT.CONTROLS_SLED` / `_TOUCH`). Surfaces and snow (step 6): Tiled `surface` (property `kind`
ice | powder | grass | needles | mud; `SLED_FEEL.surfaces` as coast distance + brake time → `SLED.SURFACES`), `Sled.surface`,
`sled:surface`; Tiled point `snow-cap` → `src/entities/SnowCap.ts` over pure `src/core/snowcap.ts` (one timeline; set off so a sled
coasting on, `Sled.coastAx`, meets the pile halfway; a hit = stumble kind 'snow'); test API `setSledSurfaces()`, `setSnowCaps()`;
landmarks `SLED_SURFACES`, `SNOW_CAPS`. What costs speed never comes right before a thing to jump or the kicker. Animals (step 7; moving
obstacles since 2026-12-19): Tiled point `crosser` (property `kind` hare | deer; five hares — A, the lower paths of forks 2 and 3, the
gauntlets of F and G — and three deer — D, E, G) →
`src/entities/Crosser.ts` over pure `src/core/crosser.ts` (runs out `CROSSER.TRIGGER_S` before the sled, then phase
`running`: back and forth along the track toward the sled and back, `pingPong()` eased over `CROSSER.GAIT[kind]` SPAN at
SPEED, following the ground via `groundAt`; `x`, `y`, `dir`, `vx`). Jump it (the deer's box is 20 px tall: timed within
~0.14 s; the hare's ~0.25 s; the bots jump at `(sled.vx − animal.vx) × SLED_ANIMAL_LEAD[kind]` px ahead), or meow within
`HEAR_PX` ahead to send it off (Game's `onMeow`); riding into it = `crashSled(kind)`; back home after a respawn. Events
`crosser:enter|flee`; test API `sled.crossers` (`kind, x, y, home, vx, width, height, phase, scared`), `setCrossers()`;
landmarks `CROSSERS`; sled.spec's `rider()` jumps animals with `jump` (meows only with `meow`), and specs that clear the
track for their own set-up call `setCrossers([])` too. The map is tuned with a scratchpad simulator (the pure `Sled`,
`Crosser` and slopes over sled.json with a rider bot): sections, jump windows of the forks and the last pit. The look (step 8): tile style `sled` = three bands (snow,
melting snow, forest floor), each a whole 7 × 13 set (`TILE_BANDS.TILES` = 91 gids apart; `banded()` shifts `SLOPE.PROFILES`
and `groundVariants(def)` by `PlatformLevelDef.tileBands`; sled-map.mjs picks the band by column); `cat-sled.png` (6 frames,
anims `CAT_SLED*`) + the sled image (`SLED_ART`, art of the track / caps / animals from `node tools/sled.mjs`, keys
`sledArtKey()`; the `branch` to duck under is a spruce bowed over the track by snow since 2026-12-18 — crown `bowed` in front
of the cat over the rectangle, as tall as it (higher than a jump), its bottom at the rectangle's bottom; trunk `bowed-trunk`
behind the track on the ground; anchors `SLED_ART.BRANCH`; the thin bough before it looked jumpable); `SLED_PARALLAX`: a layer's `fade` { from, to, out? } (`fadeAlpha()` in dawn.ts) blends the forest in over
the snow at the foot, the sled's progress follows x (2026-12-19: the forest layers have no `factorY` — sunk screens above
the world's bottom, their solid canopy showed as a band — and the snowy layers' `factorY` is scaled to the taller map); `src/systems/SledFx.ts` (`SLED_FX`: brake spray, landing / crash
puffs, the track = pure `Trail` in src/core/trail.ts, glints; `Game.snowAt()`); test API `sled.look`;
`tests/e2e/sledlook.spec.ts`. Sound (step 9): music `AUDIO.SLED_MUSIC` (sleigh bells); Game emits `sled:swish` { speed,
snow } every `SLED.SOUND.EVERY_PX` on the ground → sfx `swish` / `rustle` × speed; `snow-land`, `brake`, `puff`, `snow-fall`,
`hare`, `hooves` (Audio maps the sled / snowcap / crosser events; an animal's run-out is always heard, it warns of one still
off the screen); sled.spec's whole ride checks the sounds heard. Story (step 10): opening `sled-find` (while it plays
the cat is on foot and `Game.parkedSled` stands at the Tiled `place` `sled-parked`; cues `SLED_STORY.CUE` push / board in
`Game.onSledCue()`; spawn col 5), scene `sled-end` in the leaf pile (cue stop: `sled:stop`, the sled stays, the cat jumps
out to `sled-out`; leaf pile col 1078.5, goal col 1081), Tiled `cue` `owl-far`; props `signpost` / `leaves` (`SLED_ART.PROPS`); test API
`parkedSled`; tests in `levelscenes.spec` "the sled ride".

## Added feathers (2026-12-24, for the 1001-point badge)

Spots picked by the user on the dev grid (`?play=sled&at=<section>`, G), added in `tools/sled-map.mjs` (`feather(col, up,
value)`: `up` tiles over the track, chosen so the point lands on the cell's centre) and the map regenerated.

- E: gold col 555 row 145 (`feather(marks.e1.col + 7.5, 1.5, 10)`), between the two roots (bumps 552, 557) on the wet
  grass flat, 1.5 tiles over the track: riding past misses it, a jump anywhere from col 549 to 554.5 takes it (one from
  549–550.5 also clears both roots). Nothing there can kill.
