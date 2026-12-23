# ARES, vremenska opazovalnica

Brezplačna vremenska aplikacija (PWA) s slovenskim vmesnikom, lokalno razlago napovedi in sarkastičnim asistentom, ki govori britansko angleško ali slovensko. Nima strežnika, ključev API, prijave ali jezikovnega modela. Ime spremenite v `index.html`, `vite.config.ts`, `src/ui/Boot.tsx`, `src/App.tsx` in `src/lib/assistant.ts`.

## Zagon na računalniku

Potrebujete [Node.js](https://nodejs.org/) 22 ali novejši.

```bash
npm install
npm run dev        # razvoj
npm test           # testi analize, pogovora in govora
npm run build      # gradnja v mapo dist
npm run preview    # ogled zgrajene različice
```

`npm run e2e` preizkusi zgrajeno aplikacijo v nameščenem Chromu z umetnimi podatki.

## Brezplačna objava na GitHub Pages

1. Na GitHubu ustvarite nov **javen** repozitorij (Pages je pri brezplačnem računu na voljo za javne).
2. V mapi projekta poženite:

   ```bash
   git init -b main
   git add .
   git commit -m "ARES"
   git remote add origin https://github.com/UPORABNIK/REPOZITORIJ.git
   git push -u origin main
   ```

3. V repozitoriju odprite **Settings → Pages** in pri **Source** izberite **GitHub Actions**.
4. V zavihku **Actions** poženite »Objava na GitHub Pages« (ob naslednjih spremembah se sproži samodejno). Naslov bo `https://UPORABNIK.github.io/REPOZITORIJ/`.

Datoteke lahko naložite tudi brez Gita (**Add file → Upload files**); nobena ne presega omejitve 25 MB. Pazite, da naložite tudi skrito mapo `.github`.

**Android:** naslov odprite v Chromu, nato ⋮ → **Dodaj na začetni zaslon** ali v aplikaciji Nastavitve → Namestitev.

## Viri in pogoji

| Kaj | Vir | Pogoji |
|---|---|---|
| Napoved, iskanje krajev, morje | [Open-Meteo](https://open-meteo.com/en/terms) | brez ključa, nekomercialno, do 10.000 klicev na dan, CC BY 4.0 |
| Radar | [RainViewer](https://www.rainviewer.com/api.html) | brez ključa, osebna in izobraževalna raba, zadnji dve uri, brez zagotovila delovanja |
| Obrisi držav | Natural Earth (`world-atlas`) | javna domena |
| Pisava | Saira | SIL OFL 1.1 |
| Angleški glas | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Apache 2.0 |
| Slovenski glas in naglasi | [Open Slovene Speech](https://github.com/dl1ch/open-slovene-speech), ARTUR 1.0, Sloleks 3.1 | CC BY-SA 4.0 |

Aplikacija z oglasi ali naročnino ne bi več ustrezala brezplačnim pogojem. Zemljevid porabi 56 klicev na izris območja, rezultat hrani eno uro.

## Kako deluje

- `src/lib/weather.ts` prebere napoved in ločuje trenutno stanje od shranjene napovedi. Po 90 minutah vrednosti za »zdaj« niso več označene kot trenutne.
- `src/lib/analysis.ts` vsebuje merila 15 dejavnosti, iskanje najboljšega okna, vodno bilanco vrta, prelome vremena in pragove opozoril.
- `src/lib/assistant.ts` prepozna namen vprašanja, dan, del dneva in dejavnost po pravilih. Česar ne prepozna, prosi, da preoblikujete.
- `src/lib/speech.ts` iz istih podatkov sestavi govorjeno poročilo v izbranem jeziku.

### Pragovi opozoril

Opozorila so lasten izračun, ne uradna. Padavine: 30 mm na dan ali 10 mm/h. Sunki: 75 km/h. Burja: 60 km/h s severovzhoda, samo ob vzhodnem Jadranu in v zaledju. Veter: 45 km/h. Vročina: 35 °C ali tri dni po 32 °C. Mraz: −10 °C ali trije ledeni dnevi. Pozeba: 0 °C. Sneg: 1 cm. Temperaturni skok: 8 °C med dnevoma.

## Glas in sarkazem

V nastavitvah izberete britansko angleščino ali slovenščino. Vsak jezik ima svoj paket v `public/voice/<jezik>/`, ki se prenese ob prvi uporabi in potem deluje brez povezave.

- **Angleški:** enakovredna mešanica dveh britanskih glasov modela Kokoro-82M (`bm_george`, `bm_lewis`), Apache 2.0.
- **Slovenski:** glas `sl_SI-artur-sloleks-medium` projekta [Open Slovene Speech](https://github.com/dl1ch/open-slovene-speech), izurjen na zbirki ARTUR 1.0, z naglasi iz slovarja Sloleks 3.1. Licenca je [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); navedbe avtorjev so v `VIRI-GLASU.md` in jih ohranite. Slovenski posnetki v `public/voice/sl/` so pod isto licenco.

Glasova sta sintetična in ne posnemata nobenega igralca ali filmskega lika.

### Zvok ob zagonu

V nastavitvah izberete »Zagon sistema« (16 s, privzet), zagon velikega stroja (12 s), rockovski uvod (13 s), svoj zvok z naprave ali tišino. Po zvoku ARES pozdravi, nato se odpre napoved. »Preskoči« oboje ustavi. `start.mp3` je posnetek lastnika projekta. Stroj in rockovski uvod sta v celoti izračunana s `python scripts/zvok.py public/sound`. Pozdrav sestavi `scripts/pozdrav.py`.

Zagonska animacija ne prikazuje izmišljenih meritev: obroč kaže delež predvajanega zvoka, žarki in valovi pa njegovo izmerjeno glasnost (`src/voice/levels.ts`). Ob mirujočem prikazu ostane samo obroč.

Brskalniki zvok pogosto zadržijo do prvega dotika. Takrat se na zagonskem zaslonu za največ osem sekund prikaže »Dotaknite se za zvok«, nato se aplikacija odpre brez zvoka.

### Glasba v ozadju

V nastavitvah izberete svojo skladbo (do 60 MB). Začne se po zagonu in pozdravu ter se ponavlja, dokler je aplikacija odprta. Med govorom se stiša na petino, med poslušanjem mikrofona in ko je aplikacija v ozadju pa počaka. Glasnost je v nastavitvah, hiter izklop je nota na vrhu zaslona. Skladba ostane v shrambi brskalnika na napravi in se nikamor ne pošlje. Tujih skladb ne dodajajte v repozitorij, ker je stran javna.

### Osebnost

Modul `src/personality/` je ločen od vremenskega dela in podatkov nikoli ne spreminja:

- `library.ts` in `library-sl.ts`: 207 angleških in 230 slovenskih odzivov. Slovenski niso prevodi, vsak jezik ima za iste okoliščine svoj humor. Razvrščeni so po vremenu, dejavnostih, poročilih, pozdravih in pogovoru, vsak ima stopnjo ostrine in pogoji.
- `context.ts`: iz napovedi razbere vreme, dejavnost, del dneva, oceno zanesljivosti in resna opozorila.
- `engine.ts`: uteženo izbere odziv; zadnjih 140 si zapomni na napravi, da se ne ponavlja.
- `respond.ts`: sestavi odgovor v vrstnem redu dejstva, razlaga, pripomba, priporočilo.

Stopnje v nastavitvah: Profesionalni, Uglajeni, Sarkastični (privzeto) in Slovenski satirik. V aplikaciji je pripomba vedno zapisana slovensko; angleški glas pove svojo angleško. Ob nevarnem vremenu sta na vsaki stopnji prva opozorilo in nasvet, za njima je kvečjemu ena zadržana opomba.

Nov odziv dodajte na konec skupine in izdelajte še njegov posnetek.

Modela v aplikaciji ne tečeta. Angleški bi zahteval prenos 92 MB in bi na telefonu govoril z zamikom, slovenski pa približno 72 MB skupaj s slovarjem naglasov. Zato so celi stavki ustvarjeni vnaprej. Cena je omejen besednjak: glas ne izgovori poljubnega besedila ali imen krajev (razen Kopra). Vrednost, za katero ni posnetka, izpusti.

Ponovna izdelava po spremembi stavkov (`src/voice/catalog.ts`, `catalog-sl.ts`, `src/personality/library*.ts`):

```bash
node scripts/voice-catalog.ts en en.json
python scripts/voice_synth.py en.json kokoro-v1.0.onnx mapa-z-glasovi posnetki-en
node scripts/pack-voice.mjs en posnetki-en en.json

node scripts/voice-catalog.ts sl sl.json
python scripts/voice_synth_sl.py sl.json slovene-voice posnetki-sl
node scripts/pack-voice.mjs sl posnetki-sl sl.json
```

Skripti naredita samo manjkajoče posnetke, zato pred ponovitvijo izbrišite tiste, ki ste jim spremenili besedilo. Potrebujete Python 3.12 s paketi `misaki spacy num2words espeakng-loader phonemizer-fork kokoro-onnx onnxruntime`, spaCy model `en_core_web_sm` in ffmpeg. Model `kokoro-v1.0.onnx` je v izdajah projekta [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases), datoteki `bm_george.bin` in `bm_lewis.bin` v paketu npm `kokoro-js`, slovenski glas pa je `slovene-voice.tar.gz` v [izdajah projekta Open Slovene Speech](https://github.com/dl1ch/open-slovene-speech/releases). Besede zunaj slovarja in enakopisnice dopišite v `scripts/izgovor-sl.json`. Ob spremembi paketa povečajte številko `ares-voice-v2` v `src/voice/player.ts`.

## Omejitve

- Bližnjih vremenskih postaj ni: brezplačnega svetovnega vira meritev, ki bi deloval iz brskalnika brez ključa, nismo našli. Zemljevid kaže točke modela in to tudi pove.
- Opozorila delujejo, ko je aplikacija odprta. Potisna obvestila bi potrebovala strežnik.
- Vprašanja z mikrofonom so privzeto izklopljena, ker prepoznavanje opravi brskalnik in zvok lahko pošlje svojemu ponudniku.
- Napoved je negotova, zlasti pri nevihtah in po tretjem dnevu.
