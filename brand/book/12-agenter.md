---
title: Til AI-agenter
lede: Giv agenten denne bog. Den kan bygge en side og selv finde sine fejl.
hero: audit
---
## Arbejdsgangen
1. Find den side i bogen som passer til opgaven.
2. Hent kittet og start fra den mindste side nedenfor. Brug kun rollerne.
3. Tag logoet fra filerne. Tegn det aldrig.
4. Skriv teksten efter reglerne i denne bog.
5. Kør tjekket og ret alt: `ui-audit <adresse>`.
6. Se siden ved 390 og 1440 px i lys og mørk visning.
7. Gå reglerne igennem som tjekket ikke kan se: én pointe pr. slide, pointen først, ingen hype, figuren aldrig tegnet om og én farvet knap pr. side.

:::sample agentsteps
:::

Spørg et menneske om ny farve, nyt logo, nyt produktnavn, priser og kundenavne.

## Hent kittet
- Installér kittet fra et tag: `pnpm add github:forspringai/ui#v{{version}}`. Det er det tag bogen er bygget med. Nyere tags står på [kittets side med tags](https://github.com/forspringai/ui/tags).
- Kittet ligger nu i `node_modules/@forspring/ui/`. De tre CSS-filer er i `dist/` og skrifterne i `fonts/`.
- Kopiér `dist/` og `fonts/` til samme mappe på siden, for eksempel `/kit/`. Så finder `fonts.css` skrifterne.
- Link filerne i denne rækkefølge: `tokens.css`, `fonts.css`, `components.css`.
- Tjekket følger med kittet. Kør det med `pnpm exec ui-audit <adresse>`. Første gang skal maskinen have Chromium: `pnpm exec playwright install chromium`.
- En app med React og Vite følger opskriften i kittets `docs/recipe-app.md`.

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
<p>Kunde siden 2021. Tre aktive abonnementer.</p>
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
- Footeren står {{rhythm:section}} under `main`. Tjekket `stacked-touch` måler fra kanten af `main` og uden linjen rører de hinanden. Det er sidens eneste egne CSS.
- Skriv ingen farvekoder, ingen tal med px og ingen egne tokens på siden. Brug kittets roller som `var(--primary)`, afstande som `var(--space-4)` og rytmetrin som `var(--rhythm-flow)`.
- Eksempeldata følger [reglerne for eksempler](08-sprog.md#reglerne): Acme og Globex og tal mærket som eksempel.

## Når du er uenig i en melding
- Ret siden først. De fleste meldinger er rigtige.
- Tager reglen fejl? Så skriv det i din rapport til den person der bestilte siden. Skriv reglens navn og adressen og hvad du mener reglen læser forkert.
- Personen melder en fejl i tjekket til kittets ejer som en sag i `forspringai/ui`.
- Slå aldrig en regel fra og skriv aldrig selv en undtagelse. Et menneske afgør det.

## Regler og filer
Regelfilen er kittets `docs/usage.md`. Den nævner hver regel tjekket kender ved navn. Afsnittet "Before you call a page done" siger hvornår en side er færdig. Tjekket skriver reglens navn ved hver melding, for eksempel `block-gap` eller `stacked-touch`. Det tjekket ikke kan se står i punkt 7 ovenfor.
