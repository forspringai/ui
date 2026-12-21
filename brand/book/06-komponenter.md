---
title: Komponenter
lede: Byggeklodserne til vores egne sider og apps.
hero: components
---
## Knapper
Kun én farvet knap på hver side. Det er sidens hovedhandling. Alle andre knapper er `ghost`. Teksten siger hvad der sker.

:::sample button
:::

:::sample rules
:::

## Felter
Hvert felt har en etiket over sig. Skriv kun en hjælpetekst under når den hjælper. Fejl står ved feltet.

:::sample field
:::

:::sample fields
:::

## Kort
Et kort er én ting for sig: et resumé eller en formular. Kortet har kant hele vejen rundt og ingen skygge. Knapperne står på en række for sig i `actions`. Kortets knap er `ghost` med mindre den er sidens hovedhandling.

:::sample card
:::

```html
<div class="card">
  <h3>Acme A/S</h3>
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
- På en telefon beholder tabellen sine overskrifter. En tabel med tre kolonner eller færre passer i rammen. En bredere tabel ruller vandret og første kolonne bliver stående.

:::sample table
:::

```html
<div class="table-wrap" role="region" aria-label="Kunder" tabindex="0">
  <table>
    <thead>
      <tr><th scope="col">Kunde</th><th scope="col">Status</th><th scope="col" class="num">Beløb (kr.)</th></tr>
    </thead>
    <tbody>
      <tr><td>Acme A/S</td><td><span class="tag success">Betalt</span></td><td class="num">12.400,00</td></tr>
      <tr><td>Globex ApS</td><td><span class="tag warning">Forfalden</span></td><td class="num">8.950,00</td></tr>
      <tr><td>Holm Snedkeri</td><td><span class="tag">Ny</span></td><td class="num">1.200,00</td></tr>
    </tbody>
  </table>
</div>
```

## Kontakt (tænd og sluk)
Kontakten er en knap med `role="switch"` i en formular. Serveren sætter `aria-checked` og tegner siden igen. Den virker uden script. Ordet Til eller Fra står i knappen. Etiketten står ved siden af og er også knappens navn.

:::sample switch
:::

```html
<form method="post" action="/indstillinger">
  <span>Send faktura på mail</span>
  <button type="submit" class="switch" role="switch" aria-checked="true" aria-label="Send faktura på mail" name="faktura-mail" value="fra">
    <span class="track" aria-hidden="true"></span>
    <span class="state" aria-hidden="true">Til</span>
  </button>
</form>
```

## Mærker og signaler
- Et mærke (`tag`) er status på én ting: Betalt eller Forfalden.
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
