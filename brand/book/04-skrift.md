---
title: Smalle overskrifter og rolig tekst
lede: Archivo Condensed til overskrifter. Archivo til resten. Space Mono til kode.
hero: type
menu: Skrift
---
## Skalaen
Hvert trin har en størrelse, en skrift og en vægt.

{{table:type}}

På mobil bruger hjemmesiden de mindre størrelser `marketing-h1-min` og `marketing-h2-min`. Overskrifter er h1 til h3 og bruger størrelserne i tabellen, for eksempel `var(--text-marketing-h1)`.

## Til apps og konsoller
Apps bruger rækken App, tæt til tabeller, knapper og etiketter og rækken App, læsning til tekst. Begge står i tabellen ovenfor og i `tokens/`. Ingen tekst er under 11 px.

## Den store overskrift
- En sides h1 er indholdets h1 på {{type:content-h1-min}} til {{type:content-h1}}. Kittet sætter den selv. Skriv ingen størrelse på en h1 i en app.
- Den store h1 på {{type:marketing-h1}} står kun to steder: i toppen af en markedsside (klassen `hero`) og på titelsliden (klassen `slide`). Den er Archivo Condensed 900 og går fra `--text-marketing-h1-min` på en telefon til `--text-marketing-h1` med `clamp()`.
- På en markedsside er afsnittenes overskrift en h2 på `marketing-h2` i Condensed 800. Kortenes titel er en h3 på `marketing-h3` i Condensed 700.
- CSS'en står i [Markedssiden](12-agenter.md#markedssiden) og på [Slides](09-slides.md#slides-på-en-side).
- En side med `hero` eller slides tjekkes med `ui-audit --marketing`. Uden `--marketing` er hjemmesidens størrelser en fejl. Det er med vilje: en app har aldrig en hero.

:::sample hero
:::

## Tal og priser
- Et tal eller en pris i tekst, i et kort eller i en tabel står i Archivo (`var(--font-sans)`) med vægt 600.
- Prisen i et priskort har klassen `price`: Archivo 600 på `marketing-h3` (se [Priskort](06-komponenter.md#priskort)).
- Archivo Condensed står kun i overskrifter h1 til h3 med vægt 700 til 900. Aldrig i et `p` og aldrig i en pris.
- Det ene store tal på en Tal-slide er display: `strong class="slide-figure"` i Condensed 900 (se [Slides](09-slides.md#slides-på-en-side)).
- Tal i en tabel står til højre med klassen `num`.

## Citater
- Et citat er løbende tekst. Det står i Archivo (`var(--font-sans)`) og aldrig i Condensed.
- Størrelsen er `marketing-lede` ({{type:marketing-lede}}) med linjehøjden `--leading-marketing-lede`. Aldrig en tæt linjehøjde som en overskrifts.
- Kilden står under citatet i `figcaption` på `content-small` i `muted-foreground`.
- Markup og kode står på [Komponenter](06-komponenter.md#citat).

:::sample quote
:::

## Skrift
- Overskrift: `var(--font-display)`. Alt andet: `var(--font-sans)`. Kode: `var(--font-mono)`.
- Etiketter og små linjer står i Archivo. Space Mono er kun til kode og til den lille overlinje over et afsnit på hjemmesiden (`marketing-eyebrow`, store bogstaver).
- Skrifterne er Archivo, Archivo Condensed og Space Mono. Alle tre har åben licens og ligger i kittets `fonts/`.

## Det tjekket måler
- `font-size`: hver tekst har en størrelse fra skalaen. Uden `--marketing` kun App og indhold. Med `--marketing` også hjemmesidens trin.
- `face-by-role`: Archivo Condensed kun på h1 til h6 med vægt 700 til 900. Et `p`, et punkt, en etiket eller en knap i Condensed er en fejl. Space Mono kun i kode og i overlinjen.
- `tight-leading`: løbende tekst på to linjer eller flere har en linjehøjde på mindst 1,3 gange størrelsen. Overskrifter er undtaget. Brug altid et `--leading-*` token.
- `marketing-type` (kun med `--marketing`): en overskrift på hjemmesidens trin er Condensed med vægt 900 (h1), 800 (h2) og 700 (h3).
