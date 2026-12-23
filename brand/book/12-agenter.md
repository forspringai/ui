---
title: Til AI-agenter
lede: Giv agenten denne bog. Den kan bygge en side og selv finde sine fejl.
hero: audit
---
## Arbejdsgangen
1. Find den side i bogen som passer til opgaven.
2. Hent kittet og start fra en af siderne nedenfor. Brug kun rollerne.
3. Tag logoet fra filerne. Tegn det aldrig.
4. Skriv teksten efter reglerne i denne bog.
5. Kør tjekket og ret alt: `ui-audit --widths 390,1440 <adresse>`. En markedsside og en side med slides: `ui-audit --marketing --widths 390,1440 <adresse>`. Har du ingen shell så læs [Uden en shell](#uden-en-shell).
6. Se siden ved 390 og 1440 px i lys og mørk visning.
7. Gå reglerne igennem som tjekket ikke kan se: én pointe pr. slide, pointen først, ingen hype, figuren aldrig tegnet om og én farvet handling pr. side.

:::sample agentsteps
:::

Spørg et menneske om ny farve, nyt logo, nyt produktnavn, priser og kundenavne.

## Hent kittet
- Installér det nyeste tag, for eksempel `pnpm add github:forspringai/ui#v{{version}}`. Alle tags står på [kittets side med tags](https://github.com/forspringai/ui/tags).
- Bogen følger main. Er noget her ikke i dit tag endnu, kommer det med i det næste.
- Kittet ligger nu i `node_modules/@forspring/ui/`. Mappen `dist/` findes altid. Den har CSS-filerne og logoerne i `dist/brand/`. Skrifterne ligger ved siden af i `fonts/`.
- Kopiér `dist/` og `fonts/` side om side til samme mappe på siden, for eksempel `/kit/dist/` og `/kit/fonts/`.
- Link filerne i denne rækkefølge: `/kit/dist/tokens.css`, `/kit/dist/fonts.css` og `/kit/dist/components.css`. En markedsside og en side med slides henter også `/kit/dist/marketing.css` til sidst. En app gør det aldrig. Alle stier i bogens kode passer til den kopi. Logoerne ligger i `/kit/dist/brand/<produkt>/`.
- `fonts.css` henter skrifterne i `../fonts/` set fra sin egen mappe. Står `fonts/` ikke ved siden af `dist/` får siden ingen skrift.
- Bogens egne sider ligger i `dist/book/` og linker `../tokens.css`. Det er bogens sti inde i kittet og ikke din side.
- Tjekket følger med kittet. Første gang skal projektet have Playwright og maskinen Chromium: `pnpm add -D playwright` og så `pnpm exec playwright install chromium`.
- Kør tjekket med `pnpm exec ui-audit --widths 390,1440 <adresse>`. Sæt `--format text` på hvis et menneske skal læse svaret.
- En app med React og Vite følger opskriften i [`docs/recipe-app.md`](https://github.com/forspringai/ui/blob/main/docs/recipe-app.md) i kittets repo. Den følger ikke med når kittet installeres.

## Vælg siden
En app tjekkes med `ui-audit --widths 390,1440 <adresse>`. En markedsside og en side med slides tjekkes med `ui-audit --marketing --widths 390,1440 <adresse>`.

| Opgave | Start fra |
| --- | --- |
| En app eller en konsol | [Den mindste side](#den-mindste-side) |
| En markedsside med hero, trin, priser, citat eller spørgsmål | [Markedssiden](#markedssiden) |
| Slides på en side | [Siden med slides](09-slides.md#slides-på-en-side) |

## Den mindste side
Kopiér den og byg videre. Tjekket giver den 0 fejl ved 390 og 1440 px i lys og mørk visning.

```html
<!doctype html>
<html lang="da" data-product="appspring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kunder · AppSpring</title>
<link rel="stylesheet" href="/kit/dist/tokens.css">
<link rel="stylesheet" href="/kit/dist/fonts.css">
<link rel="stylesheet" href="/kit/dist/components.css">
<style>body > footer { margin-block-start: var(--rhythm-section); }</style>
</head>
<body>
<a class="skip" href="#main">Gå til indhold</a>
<header class="bar bar-one-row">
<div class="wrap bar-inner">
<a class="brand" href="/" aria-label="AppSpring"><img class="mark" src="/kit/dist/brand/appspring/mark.svg" alt="" width="28" height="28"><span class="word">AppSpring</span></a>
<span class="spacer"></span>
</div>
</header>
<main id="main" class="wrap">
<h1>Kunder</h1>
<div class="card">
<h2>Acme A/S</h2>
<p>Fast kunde. Fakturaen sendes på mail.</p>
<div class="actions"><button type="button">Åbn kunden</button></div>
</div>
</main>
<footer><div class="wrap foot"><a href="https://forspring.ai">forspring.ai</a></div></footer>
</body>
</html>
```

- `data-product` vælger produktets farve. Uden `data-theme` følger siden brugerens system i lys og mørk. Det er det rigtige for de fleste sider. Sæt kun `data-theme="light"` eller `data-theme="dark"` på `html` når personen selv har valgt. Så skal figuren i baren være SVG-kode (se [Filerne](01-figur.md#filerne)).
- Baren er kittets bar (se [Baren](06-komponenter.md#baren)). Det første link springer den over og går til `main`.
- Siden har én h1. Kortets titel er en h2.
- Kortets knap er sidens ene farvede knap fordi siden ikke har andet. Får siden en formular er formularens knap den farvede og kortets knap bliver `ghost`.
- Footeren står {{rhythm:section}} under `main`. Tjekket `stacked-touch` måler fra kanten af `main` og uden linjen i `style` rører de hinanden. På en app er det sidens eneste egne CSS. På en markedsside gør `marketing.css` det.
- Skriv hverken farvekoder, tal med px eller egne tokens på siden. Brug kittets roller som `var(--primary)`, afstande som `var(--space-4)` og rytmetrin som `var(--rhythm-flow)`.
- Eksempeldata følger [reglerne for eksempler](08-sprog.md#reglerne): Acme og Globex og tal mærket som eksempel.

## Markedssiden
En side med bar og menu, en hero, tre trin, tre priskort, et citat, spørgsmål, en afslutning og en footer. Kopiér den og byg videre. Tjekket med `--marketing` giver den 0 fejl ved 390 og 1440 px i lys og mørk visning.

```html
<!doctype html>
<html lang="da" data-product="sitespring">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sådan arbejder vi · SiteSpring</title>
<meta name="description" content="Sådan bygger vi jeres hjemmeside. Tre trin og faste priser.">
<link rel="stylesheet" href="/kit/dist/tokens.css">
<link rel="stylesheet" href="/kit/dist/fonts.css">
<link rel="stylesheet" href="/kit/dist/components.css">
<link rel="stylesheet" href="/kit/dist/marketing.css">
</head>
<body>
<a class="skip" href="#main">Gå til indhold</a>
<header class="bar bar-one-row">
<div class="wrap bar-inner">
<a class="brand" href="/" aria-label="SiteSpring"><img class="mark" src="/kit/dist/brand/sitespring/mark.svg" alt="" width="28" height="28"><span class="word">SiteSpring</span></a>
<nav class="bar-nav" aria-label="Hovedmenu">
<ul>
<li><a href="/produkter">Produkter</a></li>
<li><a href="/saadan-arbejder-vi" aria-current="page">Sådan arbejder vi</a></li>
<li><a href="/kontakt">Kontakt</a></li>
</ul>
</nav>
<span class="spacer"></span>
</div>
</header>
<main id="main" class="bands">
<section class="band hero" aria-labelledby="top">
<div class="wrap">
<h1 id="top">Hjemmesider der svarer jeres kunder</h1>
<p class="lede">I får en side der er hurtig og let at læse.</p>
<a class="button" href="/kontakt">Book et møde</a>
</div>
</section>
<section class="band alt" aria-labelledby="trin">
<div class="wrap">
<h2 id="trin">Tre trin</h2>
<ol class="three-cards">
<li class="card"><h3>Vi lytter</h3><p>Vi hører hvad der tager tid hos jer.</p></li>
<li class="card"><h3>Vi bygger</h3><p>I ser siden før den går i luften.</p></li>
<li class="card"><h3>Vi følger op</h3><p>Vi ser sammen på hvordan det går.</p></li>
</ol>
</div>
</section>
<section class="band" aria-labelledby="priser">
<div class="wrap">
<h2 id="priser">Priser</h2>
<div class="three-cards">
<div class="card"><h3>Start</h3><p class="price">4.500 kr.</p><p>Én side. Pris uden moms. Eksempeltal.</p></div>
<div class="card"><h3>Hjemmeside</h3><p class="price">Fra 12.400 kr.</p><p>Op til ti sider. Pris uden moms. Eksempeltal.</p></div>
<div class="card"><h3>Drift</h3><p class="price">900 kr. om måneden</p><p>Vi holder siden opdateret. Eksempeltal.</p></div>
</div>
</div>
</section>
<section class="band alt" aria-label="Citat">
<div class="wrap">
<figure class="quote">
<blockquote><p>„Nu svarer vi kunderne samme dag.“</p></blockquote>
<figcaption>Acme A/S. Et eksempel på et citat.</figcaption>
</figure>
</div>
</section>
<section class="band" aria-labelledby="spoergsmaal">
<div class="wrap">
<h2 id="spoergsmaal">Spørgsmål</h2>
<div class="faq">
<details class="explain"><summary>Hvad sker der på mødet?</summary><p>Vi spørger hvad der tager tid hos jer. Så siger vi hvad vi kan gøre.</p></details>
<details class="explain"><summary>Hvor lang tid tager det?</summary><p>Det afhænger af siden. Vi siger det før vi går i gang.</p></details>
<details class="explain"><summary>Kan vi selv rette teksten?</summary><p>Ja. I retter teksten selv når siden er i luften.</p></details>
</div>
</div>
</section>
<section class="band alt" aria-labelledby="start">
<div class="wrap">
<h2 id="start">Skal vi bygge jeres side?</h2>
<p>Vi begynder med et møde. Dér hører vi hvad siden skal kunne.</p>
<a class="button" href="/kontakt">Book et møde</a>
</div>
</section>
</main>
<footer><div class="wrap foot"><a href="https://forspring.ai">forspring.ai</a><a href="/produkter">Produkter</a><a href="/saadan-arbejder-vi">Sådan arbejder vi</a><a href="/kontakt">Kontakt</a></div></footer>
</body>
</html>
```

- Klasserne ligger i kittets fil `marketing.css`. Den står sidst af de fire filer. Siden skal ikke have sin egen CSS. Skriv heller ikke dine egne størrelser. Hver klasse står i [Klasser til en markedsside](06-komponenter.md#klasser-til-en-markedsside).
- Baren er kittets bar med sidens sider i `bar-nav`. Til og med {{breakpoint:tablet}} skjuler kittet menuen. Derfor står de samme links i footeren.
- `main` har klassen `bands`. Hvert afsnit er en `section class="band"`. Hvert andet afsnit har også `alt` og får fladen `muted`. Er det sidste afsnit et af dem går fladen helt ned til footeren.
- Den første flade står lige under baren. Tjekket `bar-gap` tillader højst `--page-top-gap` ({{space:6}}) tom side mellem baren og den første tekst. Kittets `main` giver netop den luft. Derfor har den første flade ingen luft foroven (`.band:first-child`). Luft på {{rhythm:section}} over den første overskrift er fejlen `bar-gap`.
- En flade har {{space:16}} luft foroven og forneden og {{space:10}} på en telefon. Inde i en flade står blokkene `--rhythm-flow` fra hinanden. Det er de tal tjekket `block-gap` venter med `--marketing`.
- Den store h1 står kun i `hero`. En pris har klassen `price` og et citat klassen `quote` (se [Skrift](04-skrift.md#den-store-overskrift)). Mønstrene står på [Komponenter](06-komponenter.md#tre-kort-på-en-række).
- Siden har én handling. Dens knap er farvet og står i toppen. Den samme knap står igen i den sidste flade med de samme ord og den samme adresse. Priskortene har ingen knap.
- Skal siden i luften på et SiteSpring-site? Så tjek den med `ui-audit --profile site --marketing --widths 390,1440 <adresse>`. Det kræver også `canonical`, `og:url` og et delingsbillede (se [Markedssider](11-hjemmesider.md)) og rækken fra `suiteRow()` i `@forspring/ui/suite` i footeren.

## En side for et andet firma
Er siden for et andet firma end Forspring så bruger den aldrig vores figur eller vores logo. Det gælder også ikonet i fanen. Skriv heller ikke `data-product` på `html`. Den giver siden et af vores produkters farve.

I baren står firmaets navn alene som i den første kodeblok. På en titelslide står navnet i et `p` der hvor logoet ellers står.

```html
<a class="brand" href="/" aria-label="Acme A/S"><span class="word">Acme A/S</span></a>
```

```json
{ "level": "brand", "brand": { "accent": { "light": "#0f5132" } } }
```

```js
import { readFileSync, writeFileSync } from 'node:fs'
import { customerTheme } from '@forspring/ui/theme'
const theme = JSON.parse(readFileSync('acme.json', 'utf8'))
writeFileSync('acme.css', customerTheme(theme, { selector: ':root' }).css)
```

Siden er i Forsprings blå til den får firmaets egen farve:
1. Gem den anden kodeblok som acme.json og skriv firmaets farve i den.
2. Gem den tredje som acme.mjs i projektet og kør `node acme.mjs`. Den skriver filen acme.css og finder selv farven til mørk visning. Kan farven ikke læses stopper den og foreslår en der kan.
3. Kopiér acme.css til siden og link den sidst efter kittets filer.
4. Tjek siden med `ui-audit --marketing --theme acme.json --widths 390,1440 <adresse>`. Så kender tjekket firmaets farve.

## Uden en shell
En agent uden shell kan ikke køre `ui-audit`. Den kan ikke selv se siden heller.
- Start fra en af de to sider ovenfor. De giver 0 fejl.
- Følg reglerne nedenfor i koden. Det er dem tjekket oftest finder.
- Skriv i din rapport at siden ikke er tjekket og hvilken kommando personen skal køre.

Det her måler tjekket. Du kan selv overholde det når du skriver koden:
- `font-size`: kun størrelser fra skalaen med `var(--text-*)`. Markedssidens størrelser kun på en markedsside (se [Skrift](04-skrift.md#den-store-overskrift)).
- `face-by-role`: Archivo Condensed kun i overskrifter med vægt 700 til 900 og i ét stort tal. Aldrig i et `p` eller en pris (se [Skrift](04-skrift.md#skrift)).
- `tight-leading`: løbende tekst har en linjehøjde fra `--leading-*` på mindst 1,3.
- `bar-gap`: højst `--page-top-gap` tom side under baren.
- `stacked-touch`: to blokke rører aldrig hinanden. Footeren står {{rhythm:section}} under `main`.
- `block-gap`: afstanden mellem to blokke er et rytmetrin (se [Afstand og form](05-form.md#rytme-mellem-blokke)).
- `contrast` og `palette`: kun kittets roller. Aldrig en farvekode.
- `one-h1`: én h1 på siden.
- `page-overflow-x`: siden ruller aldrig sidelæns ved 390 px. Tre kort står under hinanden på en telefon.

## Når du er uenig i en melding
- Ret siden først. De fleste meldinger er rigtige.
- Tager reglen fejl? Så skriv det i din rapport til den person der bestilte siden. Skriv reglens navn og adressen og hvad du mener reglen læser forkert.
- Personen melder en fejl i tjekket til kittets ejer som en sag i `forspringai/ui`.
- Slå aldrig en regel fra og skriv aldrig selv en undtagelse. Et menneske afgør det.

## Regler og filer
Regelfilen er [`docs/usage.md`](https://github.com/forspringai/ui/blob/main/docs/usage.md) i kittets repo. Den følger ikke med når kittet installeres. Den forklarer de fleste regler ved navn. Afsnittet „Before you call a page done“ siger hvornår en side er færdig. Tjekket skriver reglens navn ved hver melding, for eksempel `block-gap` eller `stacked-touch`. Det tjekket ikke kan se står i punkt 7 ovenfor.
