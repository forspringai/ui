# Forspring designbog: kilden

Designbogen er markdown i denne mappe. Den bygges til én side på samme adresse som demoen (`dist/book/`).
Designbogens første udgave er grundlaget; teksten her følger dens ord. Kit-filerne i `tokens/` er den ene kilde til alle værdier.

## Regler for at skrive i bogen
1. **Ingen tokenværdier i teksten.** Ingen hexkoder, ingen tal med px, ingen sekunder. Skriv en pladsholder: bygningen sætter værdien ind fra `tokens/`. Står der en værdi i prosaen, fejler bygningen.
2. **Ingen kundenavne, personnavne, e-mailadresser eller private adresser.** Repoet er offentligt. Eksempler hedder Acme og Globex. En test fejler på navnelisten.
3. **Ingen genererede billeder.** Bogen viser ikke AI-billeder af steder eller ting.
4. Seks produkter: Spring, SiteSpring, DataSpring, AppSpring, FlowSpring og PulseSpring. Forspring er kontoen.
5. En side pr. fil. Rækkefølgen er filnavnets tal. Front matter har `title` og `lede`. `hero` vælger billedet i toppen. Titlen er sidens ene navn: menuen, indholdet og linkene bruger den. Hold den så kort at den står på én linje i menuen. Lede er også sidens beskrivelse når den deles: højst 160 tegn. Delingsbilledet i `share/` tegnes af titlen, så en ny titel skal have et nyt billede.
6. **Bogen følger sine egne regler.** Næsten ingen kommaer, Space Mono kun til kode og ingen numre foran overskrifter (side 04 og 08).

## Pladsholdere (bygningen sætter dem ind)
| Skriv | Giver |
| --- | --- |
| `{{color:<rolle>:<light\|dark>}}` | farvekoden til rollen, fx `{{color:background:light}}` |
| `{{accent:<produkt>:<light\|dark>}}` | produktets accent |
| `{{contrast:<produkt>}}` `{{contrast:<produkt>:dark}}` | kontrasten papir på produktets accent i lys (eller mørk) visning, med ét komma |
| `{{space:<n>}}` | afstandstrin i px, fx `{{space:4}}` |
| `{{radius:<navn>}}` | hjørne i px: `control`, `tile`, `card`, `panel` |
| `{{type:<navn>}}` | skriftstørrelse fra skalaen, fx `{{type:marketing-h1}}` |
| `{{control:height}}` `{{control:height-small}}` `{{control:touch}}` | knaphøjde, den lille knaphøjde og hovedkontrollens mindste højde på en telefon |
| `{{rhythm:<navn>}}` | rytmetrin i px: `stack`, `flow`, `section`, `field`, `help`, `actions` |
| `{{breakpoint:<navn>}}` | brudpunkt i px: `phone`, `tablet`, `wide` |
| `{{motion:<fast\|base\|slow>}}` | varighed i sekunder |
| `{{measure}}` | bredeste tekstlinje |
| `{{version}}` | kittets version, fx i et install-tag |
| `{{table:roles}}` `{{table:accents}}` `{{table:chart}}` `{{table:space}}` `{{table:radius}}` `{{table:type}}` `{{table:products}}` | tabeller lavet af tokenfilerne |
| `:::sample <navn>` til `:::` | levende eksempel fra kittets egne hjælpere, fx `button`, `field`, `form`, `notice`, `tag`, `card`, `table`, `switch`, `signal`, `bar`, `rhythm`, `controls`, `breakpoints` (alle står i `SAMPLES` i `scripts/book.ts`) |
| `:::logo <produkt>` | logo og figur fra `brand/<produkt>/` |
Kun disse markdown-former bruges: overskrifter, afsnit, punktlister, nummererede lister, tabeller, fed, kode, kodeblokke og links. En tabelkolonne med `---:` i stregrækken er en talkolonne og står til højre.

## Kodeblokke
En kodeblok (tre backticks) er et eksempel på kode og tjekkes ikke for værdier. Markup til `bar`, `form`, `card`, `table`, `switch`, `steps`, `pricing`, `quote` og `faq` på side 06 er den samme som eksemplet over den. Den mindste side på side 12 er filen `test/fixtures/book-skeleton.html` og dens bar er den samme som på side 06. Markedssiden på side 12 er `test/fixtures/book-marketing.html` og siden med slides på side 09 er `test/fixtures/book-slides.html`. Deres CSS er `MARKETING_CSS` og `SLIDE_CSS` i `scripts/book.ts` som også tegner bogens eksempler. Testene holder dem ens og tjekket giver begge sider 0 fejl med `--marketing`. En kodeblok ombrydes i sin ramme så ingen linje bliver skåret af.

## Tal der ikke er tokens
Regelværdier uden token (fx mindste figurhøjde 16, mål 24, mindste tekst 11, bredder 390 og 1440, slidestørrelse 1920 gange 1080, delingsbillede 1200 gange 630, indholdsbredde 1200) står i en lille tilladt liste i bygningens konfiguration (`brand/book/allowed-numbers.json`). Alt andet med px, sekunder eller hexkode i prosaen fejler.

## Eksempler på det forkerte
En tabelcelle der viser hvad man ikke skal skrive, starter med `{wrong} `. Bygningen sætter `data-example-wrong` på den, og tekstreglerne i audit springer kun den over. Brug det kun til et eksempel på noget forkert, aldrig til at slukke en rigtig melding.
