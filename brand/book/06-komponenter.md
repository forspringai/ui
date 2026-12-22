---
title: Komponenter
lede: Byggeklodserne til vores egne sider og apps.
hero: components
---
## Baren
Hver side i en app starter med kittets bar over `main`. Baren har produktets figur og navn og går til forsiden. Figuren er filen `brand/<produkt>/mark.svg`. Navnet er tekst og aldrig et billede. Med kittets hjælpere tegner `bar()` baren og sætter figuren ind som SVG-kode. Så følger figuren også `data-theme`. I ren HTML ser baren sådan ud.

:::sample bar
:::

```html
<header class="bar bar-one-row">
  <div class="wrap bar-inner">
    <a class="brand" href="/" aria-label="AppSpring">
      <img class="mark" src="/kit/dist/brand/appspring/mark.svg" alt="" width="28" height="28">
      <span class="word">AppSpring</span>
    </a>
    <span class="spacer"></span>
  </div>
</header>
```

## Knapper
Kun én farvet knap på hver side. Det er sidens hovedhandling. Har siden en formular er formularens knap den farvede. Ellers er det kortets eller sidens vigtigste knap. Alle andre knapper er `ghost`. Teksten siger hvad der sker.

:::sample button
:::

:::sample rules
:::

## Felter
Hvert felt har en etiket over sig. Skriv kun en hjælpetekst under når den hjælper. Fejl står ved feltet og siger hvad personen skal gøre.

:::sample field
:::

:::sample fields
:::

## Formular
- En formular har klassen `form`. Så står felterne med rytmens afstand og formularen bliver ikke for bred.
- Hvert felt er en `.field` med en `label` og så en `input`, `select` eller `textarea`. Etikettens `for` er feltets `id`.
- Afkrydsninger der hører sammen står i et `fieldset` med en `legend`.
- Et enkelt afkrydsningsfelt står i en `label` med klassen `check`.
- Knapperne står til sidst i `actions`. Den farvede står først og `ghost` efter.

:::sample form
:::

```html
<form class="form" method="post" action="/kunder">
  <div class="field">
    <label for="kunde-navn">Navn</label>
    <input id="kunde-navn" name="navn" type="text" value="Acme A/S">
  </div>
  <div class="field">
    <label for="type">Kundetype</label>
    <select id="type" name="type">
      <option value="firma" selected>Firma</option>
      <option value="forening">Forening</option>
      <option value="privat">Privat</option>
    </select>
  </div>
  <fieldset>
    <legend>Produkter</legend>
    <label><input type="checkbox" name="produkt" value="sitespring" checked> SiteSpring</label>
    <label><input type="checkbox" name="produkt" value="dataspring"> DataSpring</label>
  </fieldset>
  <label class="check"><input type="checkbox" name="kvittering" value="ja"> Send en kvittering på mail</label>
  <div class="actions">
    <button type="submit">Gem kunden</button>
    <a class="button ghost" href="/kunder">Annullér</a>
  </div>
</form>
```

## Kort
Et kort er én ting for sig: et resumé eller en formular. Kortet har kant hele vejen rundt og ingen skygge. Knapperne står på en række for sig i `actions`. Kortets knap er `ghost` med mindre den er sidens hovedhandling. Siden har én h1. Står kortet direkte under den er kortets titel en h2. Står kortet under en h2 er titlen en h3.

:::sample card
:::

```html
<div class="card">
  <h2>Acme A/S</h2>
  <p>Kunde siden 2021. Tre aktive abonnementer.</p>
  <div class="actions">
    <button class="ghost" type="button">Åbn kunden</button>
  </div>
</div>
```

## Tabeller
- En tabel er til rækker man sammenligner på tværs af kolonner.
- Tal og beløb står til højre med klassen `num`. Beløb skrives på dansk: 12.400,00. Datoer skrives 1. december 2026.
- Tabellen står i en ramme med `role="region"` og et navn. Rammen kan rulle.
- På en telefon beholder tabellen sine overskrifter. Tre kolonner passer i rammen. Skjul en kolonne på en telefon med klassen `phone-hide` på overskriften og cellerne. En bredere tabel ruller vandret og første kolonne bliver stående. Fem kolonner ruller altid på en telefon.
- En handling på en række er en lille `ghost`-knap i sidste kolonne. Skjulte ord i `visually-hidden` gør knappens navn entydigt. Kolonnens overskrift er også skjult.

:::sample table
:::

```html
<div class="table-wrap" role="region" aria-label="Fakturaer" tabindex="0">
  <table>
    <thead>
      <tr><th scope="col">Kunde</th><th scope="col" class="phone-hide">Status</th><th scope="col" class="num">Beløb</th><th scope="col"><span class="visually-hidden">Handling</span></th></tr>
    </thead>
    <tbody>
      <tr><td>Acme A/S</td><td class="phone-hide"><span class="tag success">Betalt</span></td><td class="num">12.400,00</td><td><button class="ghost small" type="button">Åbn<span class="visually-hidden"> fakturaen til Acme A/S</span></button></td></tr>
      <tr><td>Globex ApS</td><td class="phone-hide"><span class="tag warning">Forfalden</span></td><td class="num">8.950,00</td><td><button class="ghost small" type="button">Åbn<span class="visually-hidden"> fakturaen til Globex ApS</span></button></td></tr>
    </tbody>
  </table>
</div>
```

## Kontakt (tænd og sluk)
Kontakten er en knap med `role="switch"` i sin egen formular. Den gemmer med det samme: serveren sætter `aria-checked` og tegner siden igen. Den virker uden script. Etiketten står på samme linje i en række med klassen `check` og er også knappens navn. På skærme bredere end {{breakpoint:phone}} står ordet Til eller Fra i knappen. På en telefon viser håndtagets plads det. I en større formular der gemmes med én knap bruger du et afkrydsningsfelt i stedet (se [Formular](#formular)).

:::sample switch
:::

```html
<form class="check" method="post" action="/indstillinger">
  <span>Send faktura på mail</span>
  <button type="submit" class="switch" role="switch" aria-checked="true" aria-label="Send faktura på mail" name="faktura-mail" value="fra">
    <span class="track" aria-hidden="true"></span>
    <span class="state" aria-hidden="true">Til</span>
  </button>
</form>
```

## Mærker og signaler
- Et mærke (`tag`) er status eller slags for én ting: Betalt, Forfalden eller Kunde.
- Det farvede mærke (`tag primary`) betyder ny eller nuværende, for eksempel Ny eller Denne enhed. Det er aldrig en status.
- Et signal er tilstanden for noget der bliver overvåget. Formen siger det også: prik er i orden, trekant er vær opmærksom, rombe er nede og ring er slukket.
- En besked er en hel sætning til personen.
- Alle tre har et ord. Aldrig kun farve.

:::sample tag
:::

:::sample signal
:::

## Beskeder
En besked har en tone, et ikon og en tekst. Tonen er aldrig kun farve.

:::sample notice
:::

## Bevægelse
- {{motion:fast}} når en knap skifter.
- {{motion:base}} inde i en app.
- {{motion:slow}} på hjemmesiden.
- Ingen bevægelse når brugeren har slået det fra.

Alle komponenter og regler for hvornår man bruger hvilken står i kittets `docs/usage.md`. Demoen viser dem alle.
