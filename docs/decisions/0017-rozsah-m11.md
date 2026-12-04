# ADR 0017: Rozsah Milestone 11 — ľahšia hra

- Stav: prijaté a hotové (2026-12-04)

## Kontext
Hra je verejne nasadená (https://lost-cat-game.vercel.app/) a hrá sa aj na mobile. Build má ~13 MB: ~10 MB je osem
hudobných slučiek vo WAV (22 kHz mono, ~30–40 s, každá 1,1–1,8 MB) a ~0,9 MB 44 zvukov vo WAV. Preload načíta všetko
pred úvodnou obrazovkou, takže na mobilnom dátovom pripojení sa dlho čaká na prvý obraz. Hudba a zvuky vznikajú našimi
skriptami (`tools/synth.mjs`, `music.mjs`, `sfx.mjs`); ffmpeg ani iný kódovač v systéme nie je. Slučky sú vyrenderované
tak, aby šev nebolo počuť; Phaser ich hrá bez medzery (druhý zdroj naplánovaný presne na koniec bufferu), takže
akékoľvek ticho navyše v súbore by bolo na šve počuť.

## Rozhodnutie
- **OGG (Vorbis) + MP3** namiesto WAV pre hudbu aj zvuky; Phaser dostane obe adresy a vyberie podľa prehliadača. Jeden
  formát nestačí: MP3 nemá dokonalé slučky, OGG nehrá na starších iPhonoch.
- **Kódovač v Node:** dev závislosť `wasm-media-encoders` (MIT, WebAssembly), nový skript `tools/encode.mjs`; žiadny
  ffmpeg (GPL binárka, inštalácia navyše). Hra sama kódovač neobsahuje.
- **WAV len ako medzikrok** v `tools/out/` (v .gitignore); do `public/` a do gitu idú iba OGG a MP3.
- **Šev slučky sa kontroluje** v prehliadači (dekódovaná dĺžka a plynulý prechod koniec → začiatok); ticho, ktoré pridá
  kódovač, sa odstráni.
- **Hudba levelov sa načíta na pozadí** po zobrazení úvodu; pred úvodom len zvuky a hudba úvodu.

## Dôsledky
- Build klesne približne na 3–4 MB a úvod sa ukáže skôr; presné čísla zapíšeme do README.
- Každá zmena hudby / zvukov znamená `node tools/music.mjs` (alebo `sfx.mjs`) a potom `node tools/encode.mjs`.
- `Music` musí zniesť, že skladba ešte nie je načítaná (level začne, hudba sa pridá neskôr).
- Kvalita sa mierne zníži (stratová kompresia); pri 8-bitovom zvuku by to nemalo byť počuť — overí playtest.
