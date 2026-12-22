---
title: Afstand og form
lede: Alle afstande er delelige med fire. Hjørnerne er små og rolige.
hero: spaces
---
## Afstandstrin
Alle trin er delelige med fire. Luften inde i en boks er et trin fra skalaen.

{{table:space}}

:::sample padding
:::

## Rytme mellem blokke
Afstanden mellem to blokke er et rytmetrin. En stak blokke har én afstand.
- `--rhythm-stack` er {{rhythm:stack}}: mellem delene i et kort eller en formular.
- `--rhythm-flow` er {{rhythm:flow}}: mellem blokkene i `main`.
- `--rhythm-section` er {{rhythm:section}}: mellem sidens afsnit og mellem `main` og footeren.
- Inde i et felt: `--rhythm-field` er {{rhythm:field}} under etiketten og `--rhythm-help` er {{rhythm:help}} over hjælpeteksten.
- Afsnit i en app: en `section` uden klasse i `main` står `--rhythm-section` fra afsnittet før. Kittet gør det selv. Skriv ingen margin.
- Flader på en markedsside: en `section class="band"` har {{space:16}} luft foroven og forneden og {{space:10}} på en telefon. Mellem to flader står `--rhythm-flow` fra `main`. Den første flade har ingen luft foroven fordi `main` allerede står `--page-top-gap` under baren. Se [Markedssiden](12-agenter.md#markedssiden).
- Tjekket `block-gap` melder en stak med to forskellige afstande. Tjekket `stacked-touch` melder to blokke der rører hinanden.

:::sample rhythm
:::

## Kontrolhøjde
- Knapper, felter og vælgere er {{control:height}} høje.
- Den lille størrelse er {{control:height-small}}. Den bruges i baren og i tætte rækker som en tabels rækker. Aldrig til sidens hovedhandling.
- På skærme til og med {{breakpoint:phone}} er hovedkontroller mindst {{control:touch}} høje.
- Kontroller på én række har samme højde og samme grundlinje. Tjekket `row-control-baseline` måler det.

:::sample controls
:::

## Brudpunkter
- Telefon til og med {{breakpoint:phone}}: én kolonne. I CSS skrives det `@media (max-width: 560px)`.
- Tablet til og med {{breakpoint:tablet}}: sidemenuen foldes sammen.
- Bred fra {{breakpoint:wide}}: siden har sin fulde bredde. Indholdet bliver ikke bredere.
- Skriv tallet i `@media`. En CSS-variabel virker ikke dér. Brug kun tallene her. Alle andre steder skriver du en variabel og aldrig et tal.

:::sample breakpoints
:::

## Faste regler
- Kittet sætter sidens bredde med klassen `wrap`. Skriv ikke din egen. Indhold er aldrig bredere end cirka 1200 px. Kun en side med en tabel må fylde hele vinduet.
- Et afsnit tekst er højst {{measure}} bredt. Kittet gør det selv.
- En boks har kant hele vejen rundt eller slet ingen.
- Kun det der svæver har skygge: menuer, dialoger, popovers, toasts og tooltips. Kontakten (tænd/sluk) har en lille skygge på sit håndtag. Kort har aldrig skygge.

:::sample box
:::

## Hjørner
Knapper og felter har control. Kort har card. Produktfigurens flise har tile. Paneler og dialoger har panel.

{{table:radius}}
