---
title: Én figur og ét navn
lede: Figuren er en kugle med en fjeder i midten. Den ser altid ens ud. Kun farven skifter.
hero: logo
---
## Produkternes logoer
Figuren har produktets farve. Navnet har altid tekstens farve. Forsprings egen figur har også tekstens farve.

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
- Hold en kvart figurhøjde fri på alle sider. Logoets fil har pladsen med.
- Står logoet i en kolonne med tekst starter figuren hvor teksten starter. Den frie plads står udenfor. CSS'en står på [Slides](09-slides.md#slides-på-en-side).
- I en e-mail starter billedet hvor teksten starter. Dér er den frie plads en del af billedet.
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
- Sæt ikke figuren alene i et hjørne.

:::sample logorules
:::

## Hvornår figuren står alene
Figuren står alene tre steder:
- Ved siden af navnet når navnet er tekst. Sådan er [baren](06-komponenter.md#baren).
- Som ikon i browserens fane og på telefonens hjemmeskærm.
- Gentaget som mønster på bagsider og emballage (se [Mønster](07-grafik.md#mønster-til-bagsider-og-emballage)).

Alle andre steder bruger du hele logoet. Det gælder også en forside og en plakat.

## Filerne
Hvert produkt har sin mappe i kittet: `dist/brand/<produkt>/`. Forsprings egen er `dist/brand/forspring/`. Brug filen som den er. Du kan også hente [alle logoer, skrifter og farver i én fil](forspring-brand.zip) (kit v{{version}}).
- `brand/<produkt>/logo.svg` er figur og navn i én fil. Brug den hvor siden ikke har en bar: på titelsliden og i et dokument og på en forside eller en plakat. En side har den højst én gang.
- `brand/<produkt>/mark.svg` er figuren alene. Brug den i baren og i et mønster (se [Hvornår figuren står alene](#hvornår-figuren-står-alene)).
- `brand/<produkt>/favicon.svg` er ikonet i browserens fane.
- `logo-1200x300.png` er logoet til e-mail og delingsbilleder hvor SVG ikke virker.
- `favicon-32.png` er ikonet i fanen i ældre browsere.
- `apple-touch-icon-180.png` og `icon-512.png` er ikoner til telefonens hjemmeskærm. `site.webmanifest` peger på de to.

SVG-filerne skifter farve efter brugerens system og følger ikke `data-theme`. Sæt SVG-koden ind på siden hvis temaet kan skifte.

| Hvor | Fil |
| --- | --- |
| Baren med navnet som tekst | `mark.svg` |
| Mønster på bagsider og emballage | `mark.svg` |
| Browserens fane | `favicon.svg` |
| Telefonens hjemmeskærm | `site.webmanifest` |
| Titelslide, dokument, forside og plakat | `logo.svg` |
| E-mail og delingsbillede | `logo-1200x300.png` |

En markedsside har baren. Den viser ikke logoet igen i toppen af siden.
