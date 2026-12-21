<p align="center">
  <img src="promo/banner.png" alt="Lost Cat: help her find a way home">
</p>

<p align="center">
  <b>A pixel art platformer you play in your browser, on a computer or a phone.</b><br>
  In Slovak it is <i>Zatúlaná mačka</i>. English and Slovak in the game.
</p>

<p align="center">
  <a href="https://lost-cat-game.vercel.app/"><b>▶ Play it free in your browser</b></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Phaser-4-7b3fe4" alt="Phaser 4">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-build-646cff" alt="Vite">
  <img src="https://img.shields.io/badge/tests-Vitest%20%2B%20Playwright-2ead33" alt="Vitest and Playwright">
  <img src="https://img.shields.io/badge/mobile-touch%20%2B%20installable-ffe27a" alt="Touch controls, installable">
</p>

## About the game

A little cat has lost her way, so help her find a way home: through a sunny forest, a cave full of falling stalactites,
a run from a bear she woke up deep in the cave, a forest at dusk with bats, a pitch-dark night in the deep woods where a
firefly lights her way, a boat ride down a river with a waterfall, a climb up a tall hill with an owl swooping from afar,
a sled ride down the snowy hill and a dawn walk to her cottage, where the owl guards the way.

- **Nine levels, four ways to play:** side-scrolling platforming, running toward the screen with a bear behind you, steering
  a boat down a river, and a sled ride downhill.
- **No stomping:** scare enemies with a meow, chase them off with your claws, climb vines and trees, collect feathers for
  extra lives and look for hidden golden fish.
- **A story** with a blue bird, told in short scenes between the levels and inside them.
- **Original pixel art, music and sounds.** The project's own scripts draw and compose them.
- **Plays anywhere:** keyboard or touch controls (held sideways), installable as an app on Android and an iPhone home screen,
  saves your progress; three difficulties.

<p align="center">
  <img src="docs/images/title.png" width="640" alt="The title screen: the Lost Cat logo with the cat and the blue bird on it, and the menu">
</p>

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/images/forest.png" alt="Forest"><br><b>1 · Forest</b><br>hedgehogs, crows, snakes, vines</td>
    <td align="center"><img src="docs/images/cave.png" alt="Cave"><br><b>2 · Cave</b><br>falling stalactites, a secret room</td>
    <td align="center"><img src="docs/images/bear.png" alt="Bear Chase"><br><b>3 · Bear Chase</b><br>run, the bear is right behind</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/dusk.png" alt="Forest at Dusk"><br><b>4 · Forest at Dusk</b><br>bats under the ledges</td>
    <td align="center"><img src="docs/images/night.png" alt="Deep Woods at Night"><br><b>5 · Deep Woods at Night</b><br>only a firefly's light</td>
    <td align="center"><img src="docs/images/river.png" alt="River Ride"><br><b>6 · River Ride</b><br>rocks, beavers, a waterfall</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/hill.png" alt="Up the Hill"><br><b>7 · Up the Hill</b><br>an owl swooping from afar</td>
    <td align="center"><img src="docs/images/sled.png" alt="Sled Ride"><br><b>8 · Sled Ride</b><br>down the snowy hill</td>
    <td align="center"><img src="docs/images/dawn.png" alt="Dawn"><br><b>9 · Dawn</b><br>the owl fight before home</td>
  </tr>
</table>

## Controls

| | Keyboard | Phone (held sideways) |
|---|---|---|
| Run | ← → or A D | the cross on the left |
| Jump (hold for higher) | Space, ↑, W or Z | the big button on the right |
| Climb a vine or a tree | ↑ ↓ (W S) | the cross, up and down |
| Meow: scares enemies for a moment | X | the cat head |
| Claws: chase an enemy off | C | the claws button |
| Pause and menu | Esc or P | ‖ top right |
| Music on / off | M | in Settings |

Running from the bear you move across the tunnel and jump over pebbles, roots and cracks. On the boat ← → steer and jump
hops over logs. On the sled → pushes off, ← brakes, ↓ ducks under branches.

## How it was made

- **Phaser 4** (Arcade Physics) with **TypeScript** and **Vite**; the game is a static page, deployed on Vercel.
- **Everything drawn and composed in code:** sprites, tiles, parallax backgrounds, music and sound effects are written as
  text in Node scripts (`tools/*.mjs`) and rendered to PNG and OGG + MP3. Only the font, the forest background layers
  and the spikes come from elsewhere (see the credits below).
- **Tested:** unit tests (Vitest) for the pure game logic, and Playwright tests that play the game through a dev-only test
  API: a bot plays every level section by section to check it is passable, and every text is checked to fit on screen
  in both languages, on a computer and a phone.
- **Made with [Claude Code](https://claude.com/claude-code)** since November 2026, milestone by milestone; the decisions are
  in [`docs/decisions/`](docs/decisions/) and the plan in [`docs/gameplan.md`](docs/gameplan.md) (in Slovak).
- **Versions:** the changelog lives in [`src/config/changelog.ts`](src/config/changelog.ts) and shows in the game under
  *About → Changes*.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:8080
npm run build    # typecheck + production build into dist/
npm test         # unit + end-to-end tests (run once before: npx playwright install chromium)
```

`/?play=dusk` starts a level straight away and `&at=C` at a checkpoint (dev server only). More in the project docs.

## Project docs (in Slovak)

| | |
|---|---|
| [`docs/hra.md`](docs/hra.md) | the game in detail: every level, the controls, menus and settings |
| [`docs/vyvoj.md`](docs/vyvoj.md) | development: commands, tests, level tuning tools, versions, repository layout |
| [`docs/nasadenie.md`](docs/nasadenie.md) | deployment: Vercel, GitHub Pages, itch.io, link previews |
| [`docs/gameplan.md`](docs/gameplan.md), [`docs/backlog.md`](docs/backlog.md) | the plan by milestones, ideas for later |
| [`CLAUDE.md`](CLAUDE.md), [`docs/reference/`](docs/reference/) | notes for Claude Code (in English) |

## Privacy

The game on [lost-cat-game.vercel.app](https://lost-cat-game.vercel.app/) sends anonymous play statistics (levels,
deaths, time, the game's language, computer or phone) to PostHog in the EU, so the author can see where it is too hard.
No player ID, no cookies, nothing stored for it in the browser, IP addresses discarded. Turn it off in *Settings →
statistics*; browsers with Global Privacy Control or Do Not Track start with it off. The dev server and the tests send
nothing.

## Author

**Matej Boháč** (Sonmess) · [Facebook](https://www.facebook.com/Messkun) · [Instagram](https://www.instagram.com/sonmess90/) ·
[GitHub](https://github.com/Sonmess)

## Credits

- Font [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) by Stefie Justprince, SIL Open Font License 1.1
- Forest parallax layers and spikes by [Luis Zuno (ansimuz)](https://ansimuz.itch.io/), CC0
- Project template [phaserjs/template-vite-ts](https://github.com/phaserjs/template-vite-ts), MIT
- The Claude skill in `.claude/skills/phaser-platformer/` builds on open-source skills, see its `CREDITS.md`

Every third-party asset with its source and license: [`public/assets/CREDITS.md`](public/assets/CREDITS.md).
