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
Hver side har én hovedhandling og kun dens knap er farvet. Har siden en formular er formularens knap den farvede. Ellers er det kortets eller sidens vigtigste knap. På en lang markedsside må den samme knap stå igen til sidst. Så er den også farvet og har de samme ord og den samme adresse. Alle andre knapper er `ghost`. En knap der sletter er rød og hedder `danger`. Teksten siger hvad der sker.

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
- Et enkelt afkrydsningsfelt står i en `label` med klassen `check`. Brug det også når noget skal være til eller fra. En [kontakt](#kontakt-tænd-og-sluk) hører ikke til i en formular der gemmes med en knap.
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
Et kort er én ting for sig: et resumé eller en formular. Kortet har kant hele vejen rundt og ingen skygge. Knapperne står på en række for sig i `actions`. Kortets knap er `ghost` med mindre den er sidens hovedhandling. Siden har én h1. Står kortet direkte under den er kortets titel en h2. Står kortet under en h2 er titlen en h3 som her.

Har kortet knapper og mere end ét afsnit står afsnittene i én `div` mellem titlen og knapperne. Så er der {{rhythm:stack}} mellem mærket og teksten og {{rhythm:flow}} ned til knappen. Uden den `div` får kortet to afstande og tjekket advarer med `block-gap`. Et kort uden knapper skal ikke have den. Det gælder også et priskort.

:::sample card
:::

```html
<div class="card">
  <h3>Acme A/S</h3>
  <div>
    <p><span class="tag success">Betalt</span></p>
    <p>Fast kunde. Fakturaen sendes på mail.</p>
  </div>
  <div class="actions">
    <button class="ghost" type="button">Åbn kunden</button>
  </div>
</div>
```

## Tabeller
- En tabel er til rækker man sammenligner på tværs af kolonner.
- Tal og beløb står til højre med klassen `num`. Beløb skrives på dansk: 12.400,00. Datoer skrives 1. december 2026. Beløbene i eksemplet er eksempeltal.
- Tabellen står i en ramme med `role="region"` og et navn. Rammen kan rulle.
- På en telefon beholder tabellen sine overskrifter. Tre korte kolonner passer i rammen. Skjul en kolonne på en telefon med klassen `phone-hide` på overskriften og cellerne. En bredere tabel ruller vandret og første kolonne bliver stående. Fem kolonner ruller altid på en telefon.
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
Brug ikke kontakten i en større formular der gemmes med én knap. Dér bruger du et afkrydsningsfelt (se [Formular](#formular)).

Kontakten er en knap med `role="switch"` i sin egen formular. Den gemmer med det samme: serveren sætter `aria-checked` og tegner siden igen. Den virker uden script. Etiketten står på samme linje i en række med klassen `check` og er også knappens navn. På skærme bredere end {{breakpoint:phone}} står ordet Til eller Fra i knappen. På en telefon viser håndtagets plads det.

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

## Klasser til en markedsside
En markedsside henter én fil mere end en app. Den hedder `marketing.css` og står sidst. Så virker klasserne herunder og siden skal ikke have sin egen CSS.

```html
<link rel="stylesheet" href="/kit/dist/tokens.css">
<link rel="stylesheet" href="/kit/dist/fonts.css">
<link rel="stylesheet" href="/kit/dist/components.css">
<link rel="stylesheet" href="/kit/dist/marketing.css">
```

| Klasse | Brug den til |
| --- | --- |
| `bands` | `main` på en side der er delt i flader |
| `band` | Én flade i hele sidens bredde. Med `alt` ved siden af får den farven `muted`. |
| `hero` | Den første flade med den store h1 og en `lede` |
| `three-cards` | Tre kort på en række. Sæt den på en `ol` til trin og på en `ul` til fordele uden rækkefølge. Priskort står i en `div`. |
| `price` | Prisen i et priskort |
| `quote` | Et citat med sin kilde |
| `faq` | En liste med spørgsmål og svar |

- En hel side med alle klasserne står i [Markedssiden](12-agenter.md#markedssiden). Slides har deres egne klasser i samme fil (se [Slides på en side](09-slides.md#slides-på-en-side)).
- Hent aldrig filen i en app. Navne som `price` og `quote` kan en app selv have brugt til noget andet.

## Tre kort på en række
Tre kort står på en række i klassen `three-cards`. På en telefon står de under hinanden. Trin er en `ol` så rækkefølgen er med uden numre foran overskrifterne. Kortets titel er en h3 under afsnittets h2. På en markedsside er den h2 større end i bogen. Eksemplet viser den.

:::sample steps
:::

```html
<ol class="three-cards">
  <li class="card"><h3>Vi lytter</h3><p>Vi hører hvad der tager tid hos jer.</p></li>
  <li class="card"><h3>Vi bygger</h3><p>I ser siden før den går i luften.</p></li>
  <li class="card"><h3>Vi følger op</h3><p>Vi ser sammen på hvordan det går.</p></li>
</ol>
```

## Priskort
Tre priskort er tre kort i `three-cards`. Prisen har klassen `price`: Archivo 600 og aldrig Condensed. Under prisen står hvad den dækker. Et eksempel er mærket med eksempeltal. Fylder én pris to linjer flytter teksten sig i alle tre kort så de står lige. Priskortene har ingen knap. Sidens handling står i toppen og til sidst.

:::sample pricing
:::

```html
<div class="three-cards">
  <div class="card"><h3>Start</h3><p class="price">4.500 kr.</p><p>Én side. Pris uden moms. Eksempeltal.</p></div>
  <div class="card"><h3>Hjemmeside</h3><p class="price">Fra 12.400 kr.</p><p>Op til ti sider. Pris uden moms. Eksempeltal.</p></div>
  <div class="card"><h3>Drift</h3><p class="price">900 kr. om måneden</p><p>Vi holder siden opdateret. Eksempeltal.</p></div>
</div>
```

## Citat
Et citat er en `figure` med klassen `quote`. Citatet står i `blockquote` og kilden i `figcaption`. Teksten er Archivo med luftig linjehøjde (se [Citater](04-skrift.md#citater)). Ingen kant og ingen skygge. Et citat er ægte og har en kilde. Et eksempel siger at det er et eksempel.

:::sample quote
:::

```html
<figure class="quote">
  <blockquote><p>„Nu svarer vi kunderne samme dag.“</p></blockquote>
  <figcaption>Acme A/S. Et eksempel på et citat.</figcaption>
</figure>
```

## Spørgsmål og svar
Hvert spørgsmål er en fold: `details` med klassen `explain`. Spørgsmålet står i `summary` og svaret i et `p`. Foldene står i `div class="faq"` med `--rhythm-actions` imellem så to spørgsmål aldrig rører hinanden. Den virker uden script.

:::sample faq
:::

```html
<div class="faq">
  <details class="explain"><summary>Hvad sker der på mødet?</summary><p>Vi spørger hvad der tager tid hos jer. Så siger vi hvad vi kan gøre.</p></details>
  <details class="explain"><summary>Hvor lang tid tager det?</summary><p>Det afhænger af siden. Vi siger det før vi går i gang.</p></details>
  <details class="explain"><summary>Kan vi selv rette teksten?</summary><p>Ja. I retter teksten selv når siden er i luften.</p></details>
</div>
```

## Mærker og signaler
- Et mærke (`tag`) er status eller slags for én ting: Betalt, Forfalden eller Kunde.
- En neutral tilstand har det grå mærke uden tone: Sendt eller Kladde. Mærket bliver først grønt når det er endt godt: Betalt (se [Status](03-farver.md#status)).
- Det farvede mærke (`tag primary`) betyder ny eller nuværende, for eksempel Ny eller Denne enhed. Det er aldrig en status.
- Et signal er tilstanden for noget der bliver overvåget. Formen siger det også: prik er i orden, trekant er vær opmærksom, rombe er nede og ring er slukket.
- En besked er en hel sætning til personen.
- Alle tre har et ord. Aldrig kun farve.

:::sample tag
:::

:::sample signal
:::

## Beskeder
En besked har altid en tone, et ikon og en tekst. Tonen er aldrig kun farve.

:::sample notice
:::

## Bevægelse
- {{motion:fast}} når en knap skifter.
- {{motion:base}} inde i en app.
- {{motion:slow}} på en markedsside.
- Ingen bevægelse når brugeren har slået det fra.

Alle komponenter og regler for hvornår man bruger hvilken står i [`docs/usage.md`](https://github.com/forspringai/ui/blob/main/docs/usage.md) i kittets repo. Filen følger ikke med når kittet installeres.
