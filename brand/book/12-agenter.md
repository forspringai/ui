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
- Installér kittet fra et tag: `pnpm add github:forspringai/ui#v{{version}}`. Brug det nyeste tag.
- Kittet ligger nu i `node_modules/@forspring/ui/`. De tre CSS-filer er i `dist/` og skrifterne i `fonts/`.
- Kopiér `dist/` og `fonts/` til samme mappe på siden, for eksempel `/kit/`. Så finder `fonts.css` skrifterne.
- Link filerne i denne rækkefølge: `tokens.css`, `fonts.css`, `components.css`.
- Tjekket følger med kittet. Kør det med `pnpm exec ui-audit <adresse>`. Første gang skal maskinen have Chromium: `pnpm exec playwright install chromium`.
- En app med React og Vite følger opskriften i kittets `docs/recipe-app.md`.

## Den mindste side
Kopiér den og byg videre. Tjekket giver den 0 fejl ved 390 og 1440 px i lys og mørk visning.

```html
<!doctype html>
<html lang="da" data-product="appspring" data-theme="light">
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

- `data-product` vælger produktets farve. `data-theme` er `light` eller `dark`. Uden den følger siden brugerens system.
- Det første link går til `main`. Siden har én h1.
- Kortets knap er sidens ene farvede knap. Andre knapper på siden er `ghost`.
- Footeren står {{rhythm:section}} under `main`. Ellers rører de hinanden.

## Når du er uenig i en melding
- Ret siden først. De fleste meldinger er rigtige.
- Mener du at reglen tager fejl, så skriv det i din rapport til den person der bestilte siden. Skriv reglens navn og adressen og hvad du mener reglen læser forkert.
- Personen melder en fejl i tjekket til kittets ejer som en sag i `forspringai/ui`.
- Slå aldrig en regel fra og skriv aldrig selv en undtagelse. Et menneske afgør det.

## Regler og filer
Regelfilen er kittets `docs/usage.md`. Den nævner hver regel tjekket kender ved navn. Afsnittet "Before you call a page done" siger hvornår en side er færdig. Tjekket skriver reglens navn ved hver melding, for eksempel `block-gap` eller `stacked-touch`. Det tjekket ikke kan se står i punkt 7 ovenfor.
