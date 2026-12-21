---
title: Smalle overskrifter og rolig tekst
lede: Archivo Condensed til overskrifter. Archivo til resten. Space Mono til kode.
hero: type
---
## Skalaen
Hvert trin har en størrelse, en skrift og en vægt.

{{table:type}}

På mobil bruger hjemmesiden de mindre størrelser `marketing-h1-min` og `marketing-h2-min`. Overskrifter er h1 til h3 og bruger størrelserne i tabellen, for eksempel `var(--text-marketing-h1)`.

## Til apps og konsoller
Apps bruger rækken App, tæt til tabeller, knapper og etiketter og rækken App, læsning til tekst. Begge står i tabellen ovenfor og i `tokens/`. Ingen tekst er under 11 px.

## Skrift
- Overskrift: `var(--font-display)`. Alt andet: `var(--font-sans)`. Kode: `var(--font-mono)`.
- Etiketter og små linjer står i Archivo. Space Mono er kun til kode og til den lille overlinje over et afsnit på hjemmesiden (`marketing-eyebrow`, store bogstaver).
- Skrifterne er Archivo, Archivo Condensed og Space Mono. Alle tre har åben licens og ligger i kittets `fonts/`.
