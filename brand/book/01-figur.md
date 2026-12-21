---
title: Én figur og ét navn
lede: Figuren er en kugle med en fjeder i midten. Den ser altid ens ud. Kun farven skifter.
hero: logo
---
## Produkternes logoer
Figuren har produktets farve. Navnet har altid tekstens farve.

:::logo spring
:::

:::logo sitespring
:::

:::logo dataspring
:::

:::logo appspring
:::

:::logo flowspring
:::

:::logo pulsespring
:::

## Fri plads og mindste størrelse
- Hold en kvart figurhøjde fri på alle sider. Logoets fil har den fri plads med.
- Figuren er mindst 16 px høj.
- Navnet står altid efter figuren.
- Hent altid logoet fra filerne i `brand/<produkt>/`.

:::sample clearspace
:::

## Det må man ikke
- Stræk ikke figuren.
- Drej ikke figuren.
- Tegn den ikke som omrids.
- Læg ikke noget til.
- Del ikke navnet i to farver.

:::sample logorules
:::

## Filerne
Hvert produkt har sin mappe i kittet. Brug filen som den er.
- `brand/<produkt>/logo.svg` er figur og navn. Brug den på sider og i dokumenter.
- `brand/<produkt>/mark.svg` er figuren alene. Brug den når navnet allerede står ved siden af. Baren gør det: figuren og så navnet som tekst (se [Baren](06-komponenter.md#baren)).
- `brand/<produkt>/favicon.svg` er ikonet i browserens fane.
- `logo-1200x300.png` er logoet til e-mail og delingsbilleder hvor SVG ikke virker.
- `favicon-32.png` og `apple-touch-icon-180.png` og `icon-512.png` er ikoner til ældre browsere og telefonens hjemmeskærm. `site.webmanifest` peger på dem.

SVG-filerne skifter farve efter brugerens system og følger ikke `data-theme`. Sæt SVG-koden ind på siden hvis temaet kan skifte.
