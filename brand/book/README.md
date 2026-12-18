# Forspring designbog: kilden

Designbogen er markdown i denne mappe. Den bygges til én side på samme adresse som demoen (`dist/book/`).
Designbogens første udgave er grundlaget; teksten her følger dens ord. Kit-filerne i `tokens/` er den ene kilde til alle værdier.

## Regler for at skrive i bogen
1. **Ingen tokenværdier i teksten.** Ingen hexkoder, ingen tal med px, ingen sekunder. Skriv en pladsholder: bygningen sætter værdien ind fra `tokens/`. Står der en værdi i prosaen, fejler bygningen.
2. **Ingen kundenavne, personnavne, e-mailadresser eller private adresser.** Repoet er offentligt. Eksempler hedder Acme og Globex. En test fejler på navnelisten.
3. **Ingen genererede billeder.** Bogen viser ikke AI-billeder af steder eller ting.
4. Seks produkter: Spring, SiteSpring, DataSpring, AppSpring, FlowSpring og PulseSpring. Forspring er kontoen.
5. En side pr. fil. Rækkefølgen er filnavnets tal. Front matter har `title` og `lede`.

## Pladsholdere (bygningen sætter dem ind)
| Skriv | Giver |
| --- | --- |
| `{{color:<rolle>:<light\|dark>}}` | farvekoden til rollen, fx `{{color:background:light}}` |
| `{{accent:<produkt>:<light\|dark>}}` | produktets accent |
| `{{contrast:<produkt>}}` | kontrasten papir på produktets accent, med ét komma |
| `{{space:<n>}}` | afstandstrin i px, fx `{{space:4}}` |
| `{{radius:<navn>}}` | hjørne i px: `control`, `tile`, `card`, `panel` |
| `{{type:<navn>}}` | skriftstørrelse og vægt fra skalaen, fx `{{type:marketing-h1}}` |
| `{{control:height}}` | knaphøjde |
| `{{motion:<fast\|base\|slow>}}` | varighed i sekunder |
| `{{measure}}` | bredeste tekstlinje |
| `{{table:roles}}` `{{table:accents}}` `{{table:chart}}` `{{table:space}}` `{{table:radius}}` `{{table:type}}` | tabeller lavet af tokenfilerne |
| `:::sample <navn>` til `:::` | levende eksempel fra kittets egne hjælpere: `button`, `field`, `notice`, `tag`, `card`, `table`, `signal` |
| `:::logo <produkt>` | logo og figur fra `brand/<produkt>/` |
Kun disse markdown-former bruges: overskrifter, afsnit, punktlister, nummererede lister, tabeller, fed, kode og links.

## Tal der ikke er tokens
Regelværdier uden token (fx mindste figurhøjde 16, mål 24, mindste tekst 11, bredder 390 og 1440, slidestørrelse 1920 gange 1080, indholdsbredde 1200) står i en lille tilladt liste i bygningens konfiguration (`brand/book/allowed-numbers.json`). Alt andet med px, sekunder eller hexkode i prosaen fejler.

## Eksempler på det forkerte
En tabelcelle der viser hvad man ikke skal skrive, starter med `{wrong} `. Bygningen sætter `data-example-wrong` på den, og tekstreglerne i audit springer kun den over. Brug det kun til et eksempel på noget forkert, aldrig til at slukke en rigtig melding.
