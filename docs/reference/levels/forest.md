# Level 1 — the forest (`forest`, `level1.json`)

> Reference for Claude, moved out of `CLAUDE.md` on 2026-12-18 so that every session does not load it. English, like
> `CLAUDE.md` (the Slovak-docs rule is for the project's own docs). Index: [docs/reference/README.md](../README.md).

- Level `src/levels/level1.json` uses that tileset (autotiled 3×3 block); it opens in Tiled because the
  tileset image path is relative to the map. The JSON is the source of truth (edit it in Tiled or with a script).
  352 columns: cols 0–113 are the M1 course (run, pits, wall, climb); 113–136 hedgehogs (ground + ledge),
  136–157 moving platforms over a wide pit up to a cliff, 157–196 the grove (added 2026-12-11, 40 columns put in at col
  160: the cliff top to col 162, two steps down (rows 11, 13), the floor at row 15 with a snake 176–178 seen spraying from
  the steps, a hedgehog 182–187, a trunk at col 192 (rows 9–14) by the wall (cols 194+, row 9): a jump into it catches it,
  the pull-up lands by a gold feather, col 194), 197–229 the cliff (to col 216) and a crumbling bridge under a crow (two
  planks, cols 218–220 and 223–225, the crow flying cols 218–225 over them), 230–269 the finale (M12 step 6 rework: off
  the snake's cliff 233–235, hedgehog 240–246, an up-and-down crow at col 250, hedgehog 254–260, pit 264–266 with a silver
  feather), 270–321 the vines (added 2026-12-11: campfire 270, vine col 279 rows 5–13 with three blue feathers up to the
  ledge cols 281–285 row 5, a short pit 282–287 (silver over it on a full jump), the vine at col 289 rows 0–13 caught in
  that jump and climbed down to the ground, a yarn ball by its foot (col 290.5) on easy only (Tiled `difficulty` 'easy',
  `respawn`: back after a death, 2026-12-20), hedgehog 293–297 (gold over it), an up-and-down crow at col 303, snake
  309–311), 322–351 the owl's clearing (campfire 322, the owl's tree at col 326, pit 330–332, the scene 333–335, the rock
  with the small hole, `exit-hole`, cols 343–351, goal 345–346). Checkpoints at 56, 113, 157, 197, 270, 322 (sections
  A–G; the ones at cols 73, 136 and 190 (now 230) were removed 2026-12-11); a checkpoint's trigger reaches
  `CHECKPOINT.TRIGGER_TILES` above its campfire (a jump over it counts).
  M3 additions: a trunk at col 59 up to a ledge (row 7, cols 61–63, gold feather) over the wide pit; snakes at 76–79 and
  on the finale cliff (now 233–235). The start (L1-A) has nothing to climb since the tuning of 2026-12-11 (the trunk at
  col 1, its ledge and the vine at col 7 with their four feathers were removed: new moves come one by one); the second
  trunk is the grove's (section D), the vines come only in section F (climb.spec tests vines in the dusk forest, col 168).
  The plateau (cols 36–44) has a silver feather at col 36 (the yarn ball there until 2026-12-11; the first yarn is at col
  136, where the checkpoint was) and a gold one over its spikes at col 42. The silver feather on the cliff at col 228 was
  a yarn ball until 2026-12-11 (level 1 has one yarn ball on every difficulty, col 136; a second on easy only, col 290.5). 136 feather points in all (126 until 2026-12-24).
  Section B (cols 56–112) runs from the wide pit past the snake to the last pit since the checkpoint at col 73 went
  (2026-12-11); a hedgehog patrols cols 96–102 under the platforms (the second in `HEDGEHOGS`, `enemies[1]`); the highest of
  them (cols 103–106, row 6, a silver feather on it) crumbles since 2026-12-11, the first crumble the player meets, with
  flat empty ground under it (the crumble with the gold feather at col 110 is gone).
  Section C (cols 113–156) runs on past the yarn ball (col 136) over the moving platforms since the checkpoint at col
  136 went too. Section D is the grove (`route.spec` "grove"), E (cols 197–269) the bridge and the finale, F the vines
  (`route.spec` "vines"), G the clearing. First meetings made safe (2026-12-11): a secret room in the plateau (cols 41–44,
  rows 13–14, entrance right, a golden fish, `level1:0`; secret.spec "level 1"), a floor under the first moving platform
  (cols 138–146: a fall there is a step down; the vertical one at col 150 is still over a pit), the first crumble in
  section B over flat ground (cols 103–106, `crumbles[0]`, see above) and the grove's snake on open ground.

## Added feathers (2026-12-24, for the 1001-point badge)

Spots picked by the user on the dev grid (`?play=forest&at=<section>`, G); `level1.json` has no generator: a Tiled point
at the cell's centre (`(col + 0.5) * 16`, `(row + 0.5) * 16`), put in the objects right after the feather before it.

- E: gold col 250 row 10, in the up-and-down crow's column (col 250, its centre y 133–235, ~5.8 s a round trip) between
  the hedgehogs (240–246, 254–260): only a full jump reaches it (the cat's top at the apex ~4 px into its box), and only
  while the crow is near its top (y < ~150, about a second a round); mistimed, the crow gets the cat.
