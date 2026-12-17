---
title: Smalle overskrifter og rolig tekst
lede: Archivo Condensed til overskrifter. Archivo til resten. Space Mono til kode.
---
## Til hjemmesider og tryk
{{table:type}}

På mobil er den store overskrift og overskriften mindre (se tabellen). Klasserne hedder `.display-h1`, `.display-h2`, `.display-h3`, `.lede`, `.body`, `.small` og `.eyebrow`.

## Til apps og konsoller
Apps bruger den lille skala fra kittet. Den står i `tokens/` og vises i tabellen ovenfor under app. Ingen tekst er under 11 pixels.

## Skrift
- Overskrift: `var(--font-display)`. Alt andet: `var(--font-sans)`. Kode: `var(--font-mono)`.
- Skrifterne er Archivo, Archivo Condensed og Space Mono. Alle tre har åben licens og ligger i kittets `fonts/`.
