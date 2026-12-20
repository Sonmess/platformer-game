# Reference for Claude

Details that `CLAUDE.md` held until 2026-12-18, moved here so that a session loads them only when its task needs them.
They are in English, like `CLAUDE.md`. The Slovak-docs rule is for the project's own docs (gameplan, backlog, decisions,
`docs/hra.md`, `vyvoj.md`, `nasadenie.md`); the README is in English since 2026-12-18 (the repository's front page). Before working on a level or a system, read its file below. When a feature changes, update its file here.
Add a line to `CLAUDE.md` only for a rule that every session must know.

## Levels (in play order, `LEVEL_ORDER`)

- [levels/forest.md](levels/forest.md): level 1, the forest (`level1.json`): sections, checkpoints, landmarks of every column range.
- [levels/cave.md](levels/cave.md): level 2, the cave (`level2.json`): bats, stalactite hall, boulders, the bear's signs, the tunnel exit.
- [levels/bear.md](levels/bear.md): level 3, the bear's run (`bear.json`, `Chase` scene): view, the bear, obstacles, look, den, cave, finale, descent.
- [levels/dusk.md](levels/dusk.md): level 4, the dusk forest (`level3.json`): sections A–D, the lift, the high road, the exit into the woods.
- [levels/night.md](levels/night.md): level 5, the night in the deep woods (`night.json`): darkness, firefly, mushrooms, toads, spiders, moths, web, cues.
- [levels/river.md](levels/river.md): level 6, the boat ride (`level4.json` route, `River` scene): projection, obstacles, falls, beavers, currents, shore.
- [levels/hill.md](levels/hill.md): level 7, up the hill (`hill.json`): tall camera, landing, the owl's strike, cover, wind, look, the hilltop scene.
- [levels/sled.md](levels/sled.md): level 8, the sled ride (`sled.json`): slopes, the ride, jumps and crashes, surfaces, snow caps, animals, look, sound, story.
- [levels/dawn.md](levels/dawn.md): level 9, the dawn (`level5.json`): the boulder, the owl boss, the cottage and the ending.

## Systems

- [systems/levels-and-runs.md](systems/levels-and-runs.md): `LEVELS` as data, death and respawn, lives and difficulty, entries ('new' / 'next' / 'replay' / 'retry'), saved progress, the level-tuning dev tools (`?at=`, G overlay, `tools/level-maps.mjs`).
- [systems/mechanics.md](systems/mechanics.md): feathers, yarn ball, meow, claw, enemies (hedgehog, crow, snake, bat), moving platforms and their physics-step gotchas, climbing, stalactites, secret rooms, crumbling platforms.
- [systems/story.md](systems/story.md): story scenes between levels, the epilogue, little scenes inside levels (`Cutscene`, dialogue box, speakers, birds, named places).
- [systems/menus.md](systems/menus.md): the title menu and Settings, the logo, the pause menu, languages (`texts.ts`, `setLanguage()`, `language:change`, fit check).
- [systems/badges.md](systems/badges.md): badges (M18): the rules, `Badges` on the bus, the `Toast` popup, the Badges / Rewards screen, cat skins by runtime recolouring (`applySkin`), storage, test API.
- [systems/analytics.md](systems/analytics.md): anonymous statistics (M17): the records and their properties, the queue and batches, `Analytics` on the bus and the page, new bus events, the dev log in the test API.
- [systems/mobile.md](systems/mobile.md): touch controls, tapping, touch mode and the portrait overlay, visible area on iPhone, home-screen hint and Android install card, production build and deployment.
- [systems/art-and-audio.md](systems/art-and-audio.md): pixel art and sound generators (`tools/*.mjs`), OGG/MP3 encoding and loop trimming, background music loading, parallax, juice, ground tiles, the font.
- [history.md](history.md): the milestone-by-milestone status paragraph as it stood on 2026-12-18.
