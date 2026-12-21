// The promo trailer (2026-12-20): 24 s of the game in Slovak: a second of silence over the forest, then a shot per level
// cut on the beat of the trailer music (tools/promo-music.mjs, 120 BPM; a shot = 3 s = 6 beats), from 19 s the cottage
// with the logo and the call to play while the music's last chord rings out. Two cuts:
//   promo/trailer-9x16.mp4   1080 × 1920 (Instagram Reels and stories): the logo on top, the game, a caption under it
//   promo/trailer-16x9.mp4   1920 × 1080 (Facebook): the game full screen, captions at the top, the logo at the end
// (promo/*.mp4 is not in git: big, and made again from the game.)
// Run with the dev server up (`npm run dev`, it needs the test API; another port: `PORT=8082 node ...`) and ffmpeg on the PATH:
//   node tools/promo-video.mjs                    → capture every shot, then render both cuts
//   node tools/promo-video.mjs capture cave bear  → capture only these shots again (then render)
//   node tools/promo-video.mjs render             → only render, from the shots captured before
//   node tools/promo-video.mjs sheet cave         → a contact sheet of a captured shot (tools/out/promo/sheet-cave.png)
// Capturing: each shot starts its level at a section (`?play=<id>&at=<section>`), skips the opening scene, hides the HUD,
// moves the cat and waits for its moment (`prep`), then the game loop is put to sleep and stepped by hand at 60 Hz: every
// step is a frame (the 480 × 270 canvas as PNG, so nothing is dropped however slow the machine), while `inputs` hold and
// release the test API's keys at given ms of the shot (or, `xInputs`, once the cat passes an x). The browser is muted: every sound effect the game plays is
// logged with its frame and mixed in again from public/assets/own/sfx/ over the music.
import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { HOME_AT, LENGTH } from './promo-music.mjs';

const DEV = `http://localhost:${process.env.PORT ?? 8080}`;
const GAME = { WIDTH: 480, HEIGHT: 270 };
const FPS = 60;
const OUT = 'tools/out/promo';                         // frames, logged sounds, text files (not in git)
const MUSIC = `${OUT}/trailer.wav`;
const FONT = 'public/assets/fonts/PixelifySans.ttf';
const BG = '0x15102a';                                  // the vertical cut's background: the night sky of the logo
const YELLOW = '0xffe27a';                              // the call to action, as on the link card (tools/promo.mjs)

/**
 * The shots, in order, `secs` long (all together the music's LENGTH; the last starts at its HOME_AT). `url` = where the
 * level starts; `prep` = setup before the capture, with the loop going (teleport, keys held, waits, a scene skipped, a
 * condition over the test API's state `s`); `inputs` = [ms into the shot, 'hold' | 'release' | 'press', keys, press ms];
 * `xInputs` = the same at the cat's x (world px) instead of ms; `stopAtX` = let go of → there; `bot` = the guard below;
 * `caption` = the Slovak line; `skin` = the cat's colours (M18 rewards, a different cat in every cut; grey, the logo's
 * cat, first and last).
 */
const SHOTS = [
    // The forest (section C): hedgehogs scared by a meow and chased off with the claws.
    { name: 'forest', skin: 'grey', url: '/?play=forest&at=C', secs: 4, caption: 'Mačka hľadá cestu domov…', bot: true,
        inputs: [[0, 'hold', ['right']]], xInputs: [[2102, 'press', ['jump'], 450]] },          // over the spikes at x 2128–2160, past the ledge above (a jump under it bumps)
    // The stalactite hall (cols 138–173), from a little before it (col 127.5): they shake and fall behind the running cat,
    // which stops short of the pit (col 151) and its moving platform.
    { name: 'cave', skin: 'ginger', url: '/?play=cave&at=D', secs: 3, caption: 'jaskyňou plnou kvapľov', bot: true, stopAtX: 2380,
        prep: { teleport: [2040, 200], settleMs: 300 }, inputs: [[0, 'hold', ['right']]] },
    { name: 'bear', skin: 'siamese', url: '/?play=bear&at=B', secs: 3, caption: 'zbesilým únikom', bot: true,
        prep: { settleMs: 1000 }, inputs: [] },
    // Over the waterfall (route z 6000): the boat a moment before its brink.
    { name: 'river', skin: 'brown', url: '/?play=river&at=C', secs: 3, caption: 'dolu divokou riekou',
        prep: { teleport: [0, 5780], settleMs: 200, until: 's.river.z > s.river.fallsZ - s.river.speed * 0.6' }, inputs: [] },
    // Fork 1 in the snow (section C): a jump on its kicker (cols 284–287) flies onto the upper path through the snowdrift.
    { name: 'sled', skin: 'tuxedo', url: '/?play=sled&at=C', secs: 3, caption: 'na saniach dolu svahom',
        prep: { hold: ['right'], until: 's.player.x > 4330' }, inputs: [[0, 'hold', ['right']]], xInputs: [[284.5 * 16, 'press', ['jump'], 350]] },
    // The owl boss (arena cols 286–315): its opening words skipped, the capture starts at the warning of its first low
    // swoop; the cat jumps over it.
    { name: 'owl', skin: 'rainbow', url: '/?play=dawn&at=E', secs: 3, caption: 'čelí nástrahám', bot: true,
        prep: { teleport: [4700, 150], skipScene: true, until: "s.boss && s.boss.phase === 'warning'", timeoutMs: 60_000 }, inputs: [] },
    // Home: past the arena (the owl's tree at col 312), the cat looks at the cottage (goal cols 327–329), then walks in at
    // the very end (before the game fades to the epilogue).
    { name: 'home', skin: 'grey', url: '/?play=dawn&at=E', secs: 5, caption: null,
        prep: { teleport: [5110, 150], settleMs: 300 }, inputs: [[2400, 'hold', ['right']]] }
];
// The night and the hill shots of the first cut (2026-12-20), kept for another trailer:
//   { name: 'night', url: '/?play=night&at=E', secs: 2, caption: 'nocou so svetluškou', prep: { settleMs: 1500 },
//     inputs: [[100, 'press', ['meow'], 100], [700, 'hold', ['right']], [1100, 'release', ['right']]] },
//   { name: 'hill', url: '/?play=hill&at=D', secs: 2, caption: 'hore kopcom pred sovou', prep: { teleport: [2700, 280],
//     until: "s.owlStrike && s.owlStrike.phase === 'warning'", timeoutMs: 60_000 }, inputs: [[1050, 'press', ['meow'], 100]] },
/** The end (the last shot): the call to play, the address, a line on where it runs. */
const OUTRO = { cta: 'Hraj zadarmo v prehliadači', url: 'lost-cat-game.vercel.app', note: 'na počítači aj na mobile' };

/** Sound effects: the game's keys → files (from src/config/constants.ts, AUDIO.SFX), mixed at this share of the game's volume. */
const SFX_GAIN = 1.2;
const MUSIC_GAIN = 0.75;
/** Sounds left out: the badge popup's trill (the popup itself is hidden) and the level's end jingle over the music. */
const SKIP_SFX = new Set(['sfx-badge', 'sfx-goal']);
const SFX_FILES = Object.fromEntries([...readFileSync('src/config/constants.ts', 'utf8').matchAll(/key: '(sfx-[\w-]+)', url: '([^']+)'/g)].map(m => [m[1], `public/${m[2]}.ogg`]));

const shotFrames = shot => Math.round(shot.secs * FPS);
{
    const total = SHOTS.reduce((t, s) => t + s.secs, 0), last = total - SHOTS.at(-1).secs;
    if (Math.abs(total - LENGTH) > 1e-6 || Math.abs(last - HOME_AT) > 1e-6) throw new Error(`shots last ${total} s, the last from ${last} s; the music ${LENGTH} s, home at ${HOME_AT} s`);
}
const dirOf = shot => `${OUT}/frames/${shot.name}`;

// ---------------------------------------------------------------- capture

/** Captures shots (the trailer's, or tools/promo-stills.mjs's): `dirFor(shot)` gets the frames, `framesFor(shot)` = how many. */
export async function capture (shots, dirFor = dirOf, framesFor = shotFrames)
{
    const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
    for (const shot of shots) {
        const page = await browser.newPage({ viewport: { width: GAME.WIDTH * 2, height: GAME.HEIGHT * 2 }, locale: 'sk-SK' });
        const errors = [];
        page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver')) errors.push(m.text()); });
        // The skin: every badge earned (dev `?badges=all`) and the skin saved in the settings before the game loads.
        await page.addInitScript(skin => localStorage.setItem('lost-cat:settings', JSON.stringify({ skin })), shot.skin ?? 'grey');
        await page.goto(`${DEV}${shot.url}&badges=all`);
        await page.waitForFunction(() => ['Game', 'River', 'Chase'].includes(window.__game?.getState().scene ?? '') && window.__game.getState().hud != null);
        if (await page.evaluate(() => window.__game.getState().cutscene)) {
            await page.evaluate(() => window.__game.press(['back'], 50));       // the level's opening scene: skipped
            await page.waitForFunction(() => window.__game.getState().cutscene === null);
        }
        const prep = shot.prep ?? {};
        await page.evaluate(() => {
            const g = window.__game.game;
            for (const key of ['Hud', 'Toast']) g.scene.getScene(key)?.sys.setVisible(false);
            // Log every sound effect with the step it plays on (music goes through its own sound objects, not play()).
            window.__promoSfx = []; window.__promoStep = -1;
            const play = g.sound.play.bind(g.sound);
            g.sound.play = (key, config) => { window.__promoSfx.push({ key, step: window.__promoStep, volume: config?.volume ?? 1 }); return play(key, config); };
        });
        if (prep.teleport) await page.evaluate(([x, y]) => window.__game.teleport(x, y), prep.teleport);
        if (prep.hold) await page.evaluate(keys => window.__game.hold(keys), prep.hold);
        await page.evaluate(ms => window.__game.wait(ms), prep.settleMs ?? 500);
        if (prep.skipScene) {                                                   // a little scene the teleport walked into
            await page.waitForFunction(() => window.__game.getState().cutscene !== null, null, { timeout: 15_000 });
            await page.evaluate(() => window.__game.press(['back'], 50));
            await page.waitForFunction(() => window.__game.getState().cutscene === null);
        }
        if (prep.eval) await page.evaluate(prep.eval);                          // anything else (e.g. the camera, a state)
        if (prep.until) await page.waitForFunction(expr => { try { return new Function('s', `return (${expr});`)(window.__game.getState()); } catch { return false; } }, prep.until, { polling: 'raf', timeout: prep.timeoutMs ?? 30_000 });
        if (prep.hold) await page.evaluate(keys => window.__game.release(keys), prep.hold);
        await page.evaluate(bot => {
            const g = window.__game.game;
            let t = g.loop.now || performance.now();
            g.loop.sleep();
            // The guard (`bot: true`), like a careful player (tests/e2e/route.spec.ts): a meow at an enemy close ahead or the
            // owl swooping close, the claws at a scared one in reach; over the owl boss's low swoop a jump. On the bear's run:
            // a jump over pebbles, roots and cracks just ahead in the cat's lane, a boulder ahead steered round.
            let steering = null;
            const guard = () => {
                const api = window.__game, s = api.getState(), p = s.player, c = s.chase;
                if (c) {
                    const near = (t, s) => t.z > c.z && t.z - c.z < c.speed * s;
                    if (!c.airborne && c.things.some(t => ['pebbles', 'root', 'crack'].includes(t.type) && near(t, 0.22) && (t.type === 'crack' || Math.abs(t.x - c.x) < t.width / 2 + 14))) api.press(['jump'], 200);
                    const rock = c.things.find(t => t.type === 'boulder' && near(t, 0.9) && Math.abs(t.x - c.x) < 44);
                    const dir = rock ? (rock.x > c.x ? 'left' : 'right') : null;
                    if (dir !== steering) { api.release(['left', 'right']); if (dir) api.hold([dir]); steering = dir; }
                    return;
                }
                if (!p) return;
                const ahead = (e, from, to) => e.x - p.x > from && e.x - p.x < to && Math.abs(e.y - p.y) < 28;
                const owl = s.owlStrike && s.owlStrike.phase === 'swooping' && !s.owlStrike.scared && Math.hypot(s.owlStrike.x - p.x, s.owlStrike.y - p.y) < 160;
                if (s.meow?.cooldownMs === 0 && (owl || s.enemies.some(e => e.harmful && !e.gone && !e.scared && ahead(e, -8, 56)))) api.press(['meow'], 50);
                if (s.claw?.cooldownMs === 0 && s.enemies.some(e => !e.gone && e.scared && ahead(e, -8, 30))) api.press(['claw'], 50);
                if (s.boss?.phase === 'swooping' && p.onGround && Math.abs(s.boss.x - p.x) < (window.__promoJumpAt ?? 70)) api.press(['jump'], 350);
            };
            window.__promoFrame = step => {
                if (bot) guard();
                window.__promoStep = step;
                t += 1000 / 60;
                g.step(t, 1000 / 60);
                return g.canvas.toDataURL('image/png');
            };
        }, shot.bot ?? false);
        const dir = dirFor(shot);
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir, { recursive: true });
        const frames = framesFor(shot);
        const inputs = [...shot.inputs], xInputs = [...(shot.xInputs ?? [])];
        let stopped = false;
        for (let f = 0; f < frames; f++) {
            const ms = f * 1000 / FPS;
            while (inputs.length && inputs[0][0] <= ms) {
                const [, what, keys, pressMs] = inputs.shift();
                if (what === 'press') await page.evaluate(([k, m]) => { window.__game.press(k, m); }, [keys, pressMs]);
                else await page.evaluate(([w, k]) => window.__game[w](k), [what, keys]);
            }
            if (xInputs.length || (shot.stopAtX && !stopped)) {
                const x = await page.evaluate(() => window.__game.getState().player?.x ?? 0);
                while (xInputs.length && xInputs[0][0] <= x) {
                    const [, what, keys, pressMs] = xInputs.shift();
                    if (what === 'press') await page.evaluate(([k, m]) => { window.__game.press(k, m); }, [keys, pressMs]);
                    else await page.evaluate(([w, k]) => window.__game[w](k), [what, keys]);
                }
                if (shot.stopAtX && x >= shot.stopAtX) { stopped = true; await page.evaluate(() => window.__game.release(['right'])); }
            }
            const url = await page.evaluate(step => window.__promoFrame(step), f);
            writeFileSync(`${dir}/${String(f).padStart(4, '0')}.png`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
        }
        const sfx = await page.evaluate(() => window.__promoSfx.filter(s => s.step >= 0));
        writeFileSync(`${dir}/sfx.json`, JSON.stringify(sfx, null, 1));
        const state = await page.evaluate(() => { const s = window.__game.getState(); return { scene: s.scene, skin: s.badges.skin, x: Math.round(s.player?.x ?? -1), dying: s.player?.dying ?? null, lives: s.lives ?? null }; });
        console.log(`${shot.name}: ${frames} frames, ${sfx.length} sounds (${[...new Set(sfx.map(s => s.key))].join(' ')}), ${JSON.stringify(state)}${errors.length ? `\n  console: ${errors.join(' | ')}` : ''}`);
        await page.close();
    }
    await browser.close();
}

// ---------------------------------------------------------------- render

export function ffmpeg (args, input)
{
    const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', process.env.FFLOG ? 'info' : 'error', ...(process.env.FFLOG ? ['-stats'] : []), '-y', ...args], { input, maxBuffer: 1 << 30, stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
    if (r.status !== 0) throw new Error(`ffmpeg failed (${r.status})`);
}

/** The logo as the title screen shows it: the letters, the bird sitting on the first, the cat on the last (game px PNG). */
function logo ()
{
    const art = JSON.parse(readFileSync('src/config/logoArt.ts', 'utf8').replace(/^[\s\S]*?= /, '').replace(/ as const;\s*$/, ''));
    const L = art.sk, C = art.cat, BIRD = { w: 20, h: 16, sit: 0 };
    const bird = { x: L.bird.x, y: L.bird.y - (BIRD.h - 1) }, cat = { x: L.cat.x - Math.floor(C.frameWidth / 2), y: L.cat.y - C.feetY };
    const top = Math.min(0, bird.y, cat.y), right = Math.max(L.width, cat.x + C.frameWidth);
    const file = `${OUT}/logo-sk.png`;
    ffmpeg(['-i', 'public/assets/own/logo/logo-sk.png', '-i', 'public/assets/own/bird.png', '-i', 'public/assets/own/logo/cat.png', '-filter_complex',
        `color=c=black@0:s=${right}x${L.height - top},format=rgba[bg];` +
        `[bg][0]overlay=0:${-top}[a];` +
        `[1]crop=${BIRD.w}:${BIRD.h}:${BIRD.sit * BIRD.w}:0[b];[a][b]overlay=${bird.x}:${bird.y - top}[c];` +
        `[2]crop=${C.frameWidth}:${C.frameHeight}:${C.frames.sit * C.frameWidth}:0[d];[c][d]overlay=${cat.x}:${cat.y - top}`,
        '-frames:v', '1', '-update', '1', file]);
    return { file, width: right, height: L.height - top };
}

/** All captured frames in order, piped to ffmpeg as one PNG stream. */
function framesSequence ()
{
    // One numbered sequence of every shot's frames, read by ffmpeg from disk (piped in, the encode stalled on Windows).
    const seq = `${OUT}/seq`;
    rmSync(seq, { recursive: true, force: true });
    mkdirSync(seq, { recursive: true });
    let n = 0;
    for (const shot of SHOTS) {
        const dir = dirOf(shot), files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.png')).sort() : [];
        if (files.length !== shotFrames(shot)) throw new Error(`shot "${shot.name}": ${files.length} frames, ${shotFrames(shot)} expected (capture it again)`);
        for (const f of files) copyFileSync(`${dir}/${f}`, `${seq}/${String(n++).padStart(5, '0')}.png`);
    }
    return `${seq}/%05d.png`;
}

/** drawtext of a line from a UTF-8 file (no escaping of the Slovak letters), fading in at `from` s, shown until `to`. */
function text (name, line, { size, color = 'white', x = '(w-text_w)/2', y, from, to, border = 0, shadow = 4 })
{
    const file = `${OUT}/text/${name}.txt`;
    writeFileSync(file, line);
    const fade = 0.15;
    return `drawtext=fontfile=${FONT}:textfile=${file}:fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}` +
        `:borderw=${border}:bordercolor=black:shadowx=${shadow}:shadowy=${shadow}:shadowcolor=black@0.6` +
        `:enable='between(t,${from},${to})':alpha='min(1,(t-${from})/${fade})'`;
}

/** The sound, mixed once for both cuts (a cut with 60 sound inputs at once stalled ffmpeg): the trailer music and every
 *  logged sound effect at its frame → MIX (WAV). */
const MIX = `${OUT}/mix.wav`;
function mixSound ()
{
    const firstInput = 0;
    const inputs = [], chains = [], labels = [];
    let start = 0;
    for (const shot of SHOTS) {
        const sfx = JSON.parse(readFileSync(`${dirOf(shot)}/sfx.json`, 'utf8'));
        for (const s of sfx) {
            const file = SFX_FILES[s.key];
            if (SKIP_SFX.has(s.key)) continue;
            if (!file) { console.warn(`  no file for sound ${s.key}`); continue; }
            const ms = Math.round((start + s.step / FPS) * 1000), i = firstInput + inputs.length / 2;
            inputs.push('-i', file);
            chains.push(`[${i}:a]aresample=48000,volume=${(s.volume * SFX_GAIN).toFixed(3)},adelay=${ms}:all=1[s${i}]`);
            labels.push(`[s${i}]`);
        }
        start += shot.secs;
    }
    const music = `[${firstInput + inputs.length / 2}:a]`;
    inputs.push('-i', MUSIC);
    chains.push(`${music}aresample=48000,volume=${MUSIC_GAIN}[m]`);
    chains.push(`[m]${labels.join('')}amix=inputs=${labels.length + 1}:normalize=0:duration=first,alimiter=limit=0.9,atrim=0:${LENGTH}[aout]`);
    writeFileSync(`${OUT}/sound-graph.txt`, chains.join(';'));
    ffmpeg([...inputs, '-/filter_complex', `${OUT}/sound-graph.txt`, '-map', '[aout]', '-c:a', 'pcm_s16le', MIX]);
    console.log(`${MIX}: ${labels.length} sounds over the music`);
}

function render ()
{
    if (!existsSync(MUSIC)) throw new Error(`${MUSIC} missing: run node tools/promo-music.mjs`);
    mkdirSync(`${OUT}/text`, { recursive: true });
    mkdirSync('promo', { recursive: true });
    const L = logo();
    const frames = framesSequence();
    // When each caption shows (s): a shot's caption from its start to its end; the outro's lines from its start.
    const times = []; let t = 0;
    for (const shot of SHOTS) { times.push({ shot, from: t, to: t + shot.secs }); t += shot.secs; }
    const outro = times.at(-1);
    const captions = times.filter(c => c.shot.caption);

    // A shade darkening the left of the wide cut's end (the logo and the call to play there, the cottage on the right).
    const shade = `${OUT}/shade.png`;
    ffmpeg(['-f', 'lavfi', '-i', 'color=c=black:s=1920x1080,format=rgba', '-vf', "geq=r=0:g=0:b=0:a='190*clip((1450-X)/550,0,1)'", '-frames:v', '1', '-update', '1', shade]);

    const cuts = [
        {
            file: 'promo/trailer-9x16.mp4',
            video: () => {
                // The game a little cropped at the sides (400 of 480 px), ×4 by whole pixels, then down to 1080 wide (sharp,
                // no uneven pixels while scrolling); the logo above it, the caption below, the address at the bottom.
                const crop = 400, gameH = Math.round(1080 * GAME.HEIGHT / crop), gameY = 600, capY = gameY + gameH + 70, logoScale = 4, logoY = 190;
                const parts = [
                    `[0:v]crop=${crop}:${GAME.HEIGHT}:${(GAME.WIDTH - crop) / 2}:0,scale=${crop * 4}:${GAME.HEIGHT * 4}:flags=neighbor,scale=1080:${gameH}:flags=lanczos,pad=1080:1920:0:${gameY}:color=${BG}[g]`,
                    `[1:v]scale=${L.width * logoScale}:${L.height * logoScale}:flags=neighbor[logo]`,
                    `[g][logo]overlay=(W-w)/2:${logoY}[v0]`
                ];
                const draws = [
                    ...captions.map((c, i) => text(`v-cap${i}`, c.shot.caption, { size: 78, y: capY, from: c.from, to: c.to, border: 6 })),
                    text('v-url-small', OUTRO.url, { size: 46, color: '0xc8c0e8', y: 1730, from: 0, to: outro.from, shadow: 3 }),
                    text('v-cta', OUTRO.cta, { size: 70, color: YELLOW, y: capY, from: outro.from, to: LENGTH, border: 6 }),
                    text('v-url', OUTRO.url, { size: 62, y: capY + 125, from: outro.from + 0.25, to: LENGTH, border: 5 }),
                    text('v-note', OUTRO.note, { size: 46, color: '0xc8c0e8', y: 1730, from: outro.from + 0.5, to: LENGTH, border: 0, shadow: 3 })
                ];
                parts.push(`[v0]${draws.join(',')},fade=in:st=0:d=0.25,format=yuv420p[vout]`);
                return parts.join(';');
            }
        },
        {
            file: 'promo/trailer-16x9.mp4', shade: true,
            video: () => {
                // The game full screen, captions at the top (the cat runs along the bottom); at the end a shade from the left, the logo and the call to play over it.
                const capY = 60, logoScale = 4, cx = 620, at = outro.from;
                const parts = [
                    `[0:v]scale=1920:1080:flags=neighbor[g]`,
                    `[1:v]scale=${L.width * logoScale}:${L.height * logoScale}:flags=neighbor[logo]`,
                    `[3:v]format=rgba,fade=in:st=${at}:d=0.4:alpha=1[shade]`,
                    `[g][shade]overlay=0:0:enable='gte(t,${at})'[gs]`,
                    `[gs][logo]overlay=${cx}-w/2:230:enable='gte(t,${at + 0.15})'[v0]`
                ];
                const x = `${cx}-text_w/2`;
                const draws = [
                    ...captions.map((c, i) => text(`h-cap${i}`, c.shot.caption, { size: 76, y: capY, from: c.from, to: c.to, border: 6 })),
                    text('h-cta', OUTRO.cta, { size: 68, color: YELLOW, x, y: 690, from: at + 0.35, to: LENGTH, border: 6 }),
                    text('h-url', OUTRO.url, { size: 58, x, y: 800, from: at + 0.55, to: LENGTH, border: 5 }),
                    text('h-note', OUTRO.note, { size: 44, color: '0xe8e0ff', x, y: 900, from: at + 0.75, to: LENGTH, border: 4 })
                ];
                parts.push(`[v0]${draws.join(',')},fade=in:st=0:d=0.25,format=yuv420p[vout]`);
                return parts.join(';');
            }
        }
    ];
    mixSound();
    for (const cut of cuts) {
        writeFileSync(`${OUT}/graph.txt`, cut.video());
        // Inputs: 0 the frames, 1 the logo, 2 the mixed sound, 3 the shade (looped stills limited by -t, the shade only where used).
        ffmpeg(['-framerate', String(FPS), '-i', frames, '-loop', '1', '-framerate', String(FPS), '-t', String(LENGTH), '-i', L.file, '-i', MIX,
            ...(cut.shade ? ['-loop', '1', '-framerate', String(FPS), '-t', String(LENGTH), '-i', shade] : []),
            '-/filter_complex', `${OUT}/graph.txt`, '-map', '[vout]', '-map', '2:a',
            '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-r', String(FPS), '-c:a', 'aac', '-b:a', '128k',      // mono: 192k stalls ffmpeg 9's AAC encoder
            '-t', String(LENGTH), '-movflags', '+faststart', cut.file]);
        console.log(cut.file);
    }
}

/** Every 12th frame of a shot (5 a second) in a grid, to check a shot without playing the video. */
function sheet (name)
{
    const shot = SHOTS.find(s => s.name === name);
    if (!shot) throw new Error(`no shot "${name}"`);
    const file = `${OUT}/sheet-${name}.png`, n = shotFrames(shot) / 12;
    ffmpeg(['-framerate', String(FPS), '-i', `${dirOf(shot)}/%04d.png`, '-vf', `select='not(mod(n\\,12))',tile=5x${Math.ceil(n / 5)}:padding=4:color=white`, '-frames:v', '1', '-update', '1', file]);
    console.log(file);
}

const [command = 'all', ...names] = import.meta.url === pathToFileURL(process.argv[1]).href ? process.argv.slice(2) : ['none'];
const chosen = SHOTS.filter(s => !names.length || names.includes(s.name));
if (command === 'none') { /* imported */ }
else if (command === 'all') { await capture(SHOTS); render(); }
else if (command === 'capture') { await capture(chosen); render(); }
else if (command === 'shots') await capture(chosen);
else if (command === 'render') render();
else if (command === 'sheet') for (const n of names.length ? names : SHOTS.map(s => s.name)) sheet(n);
else throw new Error(`unknown command "${command}" (all, capture, shots, render, sheet)`);
