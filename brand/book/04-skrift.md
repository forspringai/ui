---
title: Skrift
lede: Smalle overskrifter og rolig tekst. Archivo Condensed til overskrifter. Archivo til resten. Space Mono til kode.
hero: type
---
## Skalaen
Hvert trin har en størrelse, en skrift og en vægt. Prøverne er tegnet i den størrelse der står ved dem. Det gælder også på en telefon.

{{table:type}}

Tre trin har en mindre størrelse med endelsen `-min`. Den bruger siden på en telefon. Kittets h1 går fra `content-h1-min` til `content-h1` af sig selv. En markedsside gør det samme med `marketing-h1-min` og `marketing-h2-min`.

## Til apps og konsoller
Apps bruger rækken App, tæt til tabeller, knapper og etiketter og rækken App, læsning til tekst. Begge står i tabellen ovenfor og i `tokens/`. Ingen tekst er under 11 px.

## Den store overskrift
- En sides h1 er indholdets h1 på {{type:content-h1-min}} til {{type:content-h1}}. Kittet sætter den selv. Skriv ingen størrelse på en h1 i en app.
- Den store h1 på {{type:marketing-h1}} står kun to steder: i toppen af en markedsside (klassen `hero`) og på titelsliden (klassen `slide`). Den er Archivo Condensed 900 og går fra `--text-marketing-h1-min` på en telefon til `--text-marketing-h1` med `clamp()`.
- På en markedsside er afsnittenes overskrift en h2 på `marketing-h2` i Condensed 800. Kortenes titel er en h3 på `marketing-h3` i Condensed 700.
- Klasserne ligger i kittets fil `marketing.css` (se [Klasser til en markedsside](06-komponenter.md#klasser-til-en-markedsside)).
- En side med `hero` eller slides tjekkes med `ui-audit --marketing`. Uden `--marketing` er markedssidens størrelser en fejl. Det er med vilje: en app har aldrig en hero.

:::sample hero
:::

## Tal og priser
- Et tal i tekst eller i en tabel står i Archivo (`var(--font-sans)`) med samme vægt som teksten omkring det. I en tabel står det til højre med klassen `num`.
- Prisen i et priskort har klassen `price`: Archivo 600 på `marketing-h3` (se [Priskort](06-komponenter.md#priskort)).
- Ét stort tal der står alene på sin linje må stå i Archivo Condensed. I en app er det `chrome-figure` med vægt 800. På en Tal-slide er det `strong class="slide-number"` med vægt 900 (se [Slides](09-slides.md#slides-på-en-side)).

## Citater
- Et citat er løbende tekst. Det står i Archivo (`var(--font-sans)`) og aldrig i Condensed.
- Størrelsen er `marketing-lede` ({{type:marketing-lede}}) med linjehøjden `--leading-marketing-lede`. Aldrig en tæt linjehøjde som en overskrifts.
- Kilden står under citatet i `figcaption` på `content-small` i `muted-foreground`.
- Markup og kode står på [Komponenter](06-komponenter.md#citat).

:::sample quote
:::

## Skrift
- Archivo Condensed er `var(--font-display)`. Den står i overskrifter med vægt 700 til 900 og i ét stort tal. Aldrig i et `p`, en pris, en etiket eller en knap.
- Kittets h1 og h2 er Archivo Condensed. Kittets h3 er Archivo 600. På en markedsside er h3 også Condensed.
- Alt andet er Archivo: `var(--font-sans)`. Kode er Space Mono: `var(--font-mono)`.
- Etiketter og små linjer står i Archivo. Space Mono er kun til kode og til den lille overlinje over et afsnit på en markedsside (`marketing-eyebrow`, store bogstaver).
- Skrifterne er Archivo, Archivo Condensed og Space Mono. Alle tre har åben licens og ligger i kittets `fonts/`.

## Det tjekket måler
- `font-size`: hver tekst har en størrelse fra skalaen. Uden `--marketing` kun App og indhold. Med `--marketing` også markedssidens trin.
- `face-by-role`: en overskrift i Archivo Condensed har vægt 700 til 900. Et `p`, et punkt, en tabelcelle, en etiket eller en knap i Condensed er en fejl. Det samme er tekst på to linjer som ikke er en overskrift. Space Mono kun i kode og i overlinjen.
- `tight-leading`: løbende tekst på to linjer eller flere har en linjehøjde på mindst 1,3 gange størrelsen. Overskrifter er undtaget. Brug altid et `--leading-*` token.
- `marketing-type` (kun med `--marketing`): en overskrift på markedssidens trin er Condensed med vægt 900 (h1), 800 (h2) og 700 (h3).
