# Nasadenie (hosting zadarmo)

Hra je po builde len statická stránka (HTML, JS, obrázky, zvuky) — netreba žiadny server, stačí ju niekam nahrať.
Cesty sú relatívne (`base: './'` vo `vite/config.prod.mjs`), takže funguje aj v podpriečinku (napr.
`https://meno.github.io/platformer-game/`). Produkčný build neobsahuje testovacie API ani skratku `?play`.

```bash
npm run build      # → priečinok dist/ (~8 MB: hudba a zvuky v OGG aj MP3)
npm run preview    # vyskúšať build lokálne (http://localhost:4173)
```

Veľkosť hry (M11): hudba a zvuky sú v OGG a MP3 namiesto WAV a prehliadač si stiahne len jeden formát.

| | pred M11 (WAV) | po M11 |
|---|---|---|
| priečinok `dist/` | ~13 MB | ~6 MB (oba formáty; so siedmimi levelmi po M14 7,6 MB, s ôsmimi po M15 8,2 MB, s deviatimi po M16 8,5 MB) |
| hráč stiahne spolu (nezbalené) | ~13 MB | ~3,4 MB (po M14 4,3 MB, po M15 4,6 MB, po M16 5,2 MB) |
| z toho pred úvodnou obrazovkou | ~13 MB | ~2,3 MB (hudba levelov ~1,1 MB sa dotiahne na pozadí) |
| cez sieť pred úvodom (JS zbalené gzipom: ~0,4 MB namiesto 1,7 MB) | ~11,7 MB | ~1,2 MB |

## Vercel (tu beží hra)

Hra je nasadená na [lost-cat-game.vercel.app](https://lost-cat-game.vercel.app/). Nový projekt na Verceli: **Add New →
Project**, importuj repozitár z GitHubu; Vercel rozpozná Vite sám (*Build Command* `npm run build`, *Output Directory*
`dist`). Projekt prepojený s GitHubom nasadí každý push na `main`. Pri inej adrese treba v `index.html` prepísať plnú
adresu v značkách karty odkazu (pozri nižšie).

**Štatistiky (M17):** `vercel.json` má len jedno pravidlo: adresu `/ingest/*` presmeruje na PostHog EU
(`https://eu.i.posthog.com/*`). Hra tak posiela štatistiky na vlastnú doménu. Build, výstup ani nič iné to nemení.
Štatistiky sa posielajú, len keď má build kľúč projektu PostHog: premenná **`VITE_POSTHOG_KEY`** (kľúč začína na
`phc_`, je verejný a dá sa ním len posielať udalosti) v nastaveniach projektu na Verceli (*Settings → Environment
Variables*, prostredie *Production*). Bez nej hra nič neposiela. Vite ju do hry vloží pri builde, takže po jej zmene
treba nasadiť znova (*Redeploy*). Na GitHub Pages ani na itch.io adresa `/ingest` nie je, tam sa štatistiky neposielajú
(premennú tam netreba nastavovať).

## GitHub Pages (cez GitHub Actions)

1. Na GitHube v repozitári: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Vytvor súbor `.github/workflows/deploy.yml`:

   ```yaml
   name: Nasadenie na GitHub Pages
   on:
     push:
       branches: [main]
     workflow_dispatch:
   permissions:
     contents: read
     pages: write
     id-token: write
   concurrency:
     group: pages
     cancel-in-progress: true
   jobs:
     deploy:
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 22
             cache: npm
         - run: npm ci
         - run: npm run build
         - uses: actions/upload-pages-artifact@v3
           with:
             path: dist
         - id: deployment
           uses: actions/deploy-pages@v4
   ```

3. Commitni a pushni na `main`. V záložke **Actions** sa spustí nasadenie; po ~1–2 minútach je hra na
   `https://<meno>.github.io/<repozitár>/` (adresa je aj v **Settings → Pages**). Každý ďalší push na `main` ju
   aktualizuje; ručne sa dá spustiť cez **Actions → Nasadenie na GitHub Pages → Run workflow**.

## itch.io

1. `npm run build`, potom zabaľ **obsah** priečinka `dist` (nie priečinok samotný — `index.html` musí byť v koreni zipu):

   ```powershell
   Compress-Archive -Path dist\* -DestinationPath lost-cat.zip -Force
   ```

2. Na itch.io: **Create new project** → *Kind of project*: **HTML** → nahraj `lost-cat.zip` a zaškrtni
   **This file will be played in the browser**.
3. *Embed options*: rozmer **960 × 540** (16:9), zapni **Fullscreen button** a **Mobile friendly** s orientáciou
   **Landscape**. Ulož ako *Draft*, vyskúšaj a potom prepni na *Public*.

## Náhľad odkazu a propagačné obrázky

Pri zdieľaní odkazu (Messenger, WhatsApp, Slack, Facebook, X) sa ukáže karta s obrázkom `public/og-image.png`
(1200 × 630), názvom a popisom z `index.html`. Sociálne siete potrebujú plnú adresu, preto je v `index.html`
`https://lost-cat-game.vercel.app/` — pri inej adrese ju treba prepísať (značky `og:url`, `og:image`, `twitter:image`).
Kartu po nasadení overíš napr. na [opengraph.xyz](https://www.opengraph.xyz/).

V priečinku `promo/` (do hry sa nenasadzuje) sú obrázky na propagáciu: `itch-cover.png` (630 × 500, obal na itch.io),
`logo-square.png` (512 × 512, štvorcové logo, napr. ikona projektu) a `banner.png` (1440 × 480). Všetky kreslí hra
sama — začiatok lesa za súmraku (level 4: ústie jaskyne, mesiac, netopier pod rímsou, pierka, mačka), nad ním anglické logo (písmená, mačka a vtáčik ako na úvodnej
obrazovke) a podnadpis „help her find a way home“ (náhľad odkazu má navyše výzvu „play free in your browser“):

```bash
npm run dev            # v jednom termináli (skript potrebuje vývojový server)
node tools/promo.mjs   # v druhom: prekreslí og-image.png a promo/
```

**Trailer** (2026-12-20): 24-sekundové video po slovensky do rytmu vlastnej hudby (120 BPM): les 0–4 s (prvá sekunda bez
hudby), jaskyňa, útek pred medveďom, rieka, sane a súboj so sovou po 3 s, každý záber s inou farbou mačky (odmeny za
odznaky), od 19 s chalúpka s logom, výzvou „Hraj zadarmo v prehliadači“ a adresou hry, kým doznie posledný akord. Dva formáty:
`promo/trailer-9x16.mp4` (1080 × 1920, Instagram reel a príbeh: logo hore, hra, titulok pod ňou) a
`promo/trailer-16x9.mp4` (1920 × 1080, Facebook: hra na celú obrazovku, titulky hore). Videá nie sú v gite
(`.gitignore`), vyrobia sa znova z hry. Hudba je `tools/promo-music.mjs` (téma „Cesta domov“ z úvodnej obrazovky ako
akčný trailer), video `tools/promo-video.mjs`: hru pustí na danom mieste levelu, uspí jej slučku a krokuje ju po 1/60 s,
každý krok je jedna snímka (nič sa nestratí, ani keď je počítač pomalý). Zvuky hry zapíše s ich snímkou a zmieša ich
s hudbou zo súborov (prehliadač je stlmený). Zábery (miesto, dĺžka, farba mačky, klávesy, titulok) sú v poli `SHOTS` na
začiatku skriptu; ich súčet musí sedieť s dĺžkou hudby (skript to skontroluje).
Potrebuje ffmpeg v PATH (na Windows `scoop install ffmpeg`):

```bash
npm run dev                                   # v jednom termináli
node tools/promo-music.mjs                    # hudba → tools/out/promo/trailer.wav
node tools/promo-video.mjs                    # nasníma všetky zábery a zloží obe videá
node tools/promo-video.mjs capture cave owl   # nasníma znova len tieto zábery (a zloží videá)
node tools/promo-video.mjs render             # len zloží videá z nasnímaných záberov
node tools/promo-video.mjs sheet sled         # kontaktný list záberu (každá 12. snímka) na kontrolu
```

**Promo obrázky** (2026-12-21): `tools/promo-stills.mjs` sníma obrázky 16:9 z každého levelu (3 varianty na level,
v každom leveli iná farba mačky, na úsvite dúhová so svojou stopou). Snímky hry (480 × 270) zväčší ×4 na 1920 × 1080
bez rozmazania, bez HUD. Zábery sú v poli `STILLS` (miesto, klávesy, `pick` = vybraná snímka); výstup je v
`tools/out/promo/stills/` (`<level>-<1..3>.png`, prehľad `prehlad.png`). Vybrané varianty (pole `CHOSEN`) sú v
`promo/shots/level-<n>-<level>.png` (v gite), ich výrezy 4:5 pre Instagram (1080 × 1350, miesto výrezu v `CROP`) v
`promo/shots/instagram/`:

```bash
node tools/promo-stills.mjs                   # nasníma a vyrenderuje všetky obrázky
node tools/promo-stills.mjs capture dawn-2    # nasníma znova tieto (podľa začiatku mena)
node tools/promo-stills.mjs render            # znova vyrenderuje vybrané snímky (po zmene `pick`)
node tools/promo-stills.mjs keep              # vybrané varianty → promo/shots/
node tools/promo-stills.mjs crop              # ich výrezy 4:5 → promo/shots/instagram/ (netreba dev server)
node tools/promo-stills.mjs survey night      # prieskum: krátky beh z každej sekcie levelu ako kontaktné listy
```

**Výzva na inštaláciu** (2026-12-23): `tools/promo-install.mjs` odfotí kartu z úvodnej obrazovky na Androide aj na iPhone →
`promo/install/`: `android.png` a `iphone.png` (1920 × 1080, Facebook), `instagram.png` (1080 × 1350) a `story.png`
(1080 × 1920) s oboma kartami, nadpisom a adresou. Potrebuje dev server, ffmpeg nie:

```bash
node tools/promo-install.mjs
```

## Na telefóne

Na dotykovom zariadení sa samé zobrazia dotykové tlačidlá (v Nastaveniach sa dá zvoliť *vždy / nikdy*). Hra sa hrá na
šírku; prvé ťuknutie na úvodnej obrazovke požiada o celú obrazovku. Zvuk sa v prehliadačoch zapne až po prvom ťuknutí
alebo stlačení klávesu.

- **iPhone:** žiadny prehliadač na iPhone celú obrazovku nedovolí. Hra preto v prehliadači na iPhone ukáže na úvodnej
  obrazovke kartu „Hraj na celú obrazovku“ s postupom **Zdieľať → Pridať na plochu**; hra spustená z ikony na ploche
  sa otvára bez lišty prehliadača, na celú obrazovku a na šírku. Karta sa zavrie tlačidlom „Rozumiem“ (alebo Enter /
  Esc) a už sa neukáže. Hra z plochy má na iPhone vlastné úložisko — postup z prehliadača sa do nej neprenesie.
  Kontrolný zoznam pre skúšku na skutočnom iPhone: [`docs/test-iphone.md`](test-iphone.md).
- **Android:** v Chrome, Edge a Samsung Internet sa hra dá nainštalovať ako aplikácia. Keď to prehliadač ponúkne,
  úvodná obrazovka ukáže kartu „Nainštaluj si hru“ — „Inštalovať“ otvorí inštaláciu prehliadača, „Teraz nie“ kartu
  zavrie natrvalo. Nainštalovaná hra sa spúšťa rovno na celú obrazovku a na šírku. (Firefox inštaláciu neponúka.)

Presunuté z README 2026-12-18.
