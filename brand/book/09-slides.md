---
title: Slides
lede: Fem typer på en side og otte i et oplæg. Én pointe på hver slide og højst 30 ord.
hero: slide
---
## Fem typer på en side
- Titel: emnet, oplæggets titel som h1 og logoet.
- Udsagn: pointen som h2 og højst én linje under.
- To kolonner: en h2 og to kolonner med hver sin h3.
- Tal: det store tal, hvad det tæller og kilden nederst. Kilden skrives `Kilde: udgiver, årstal`. Et eksempel er mærket `(eksempeltal)`.
- Afslutning: spørgsmålet eller næste skridt som h2.

Den lille etiket øverst på en slide er emnet, for eksempel Kundeservice eller Status. Skriv aldrig typens navn på en slide. Her står det uden for hver slide så du kan kende dem fra hinanden.

:::sample slides
:::

## Slides på en side
- En slide på en side har ingen fast størrelse. Den er mindst 16:9 af sin bredde. Har den mere tekst bliver den højere. Den skærer aldrig tekst af og ruller aldrig sidelæns.
- Titlen og det store tal står på `marketing-h1`. Slidens h2 står på `marketing-h2`. Kolonnernes h3 står på `marketing-h3`. Teksten står på `marketing-lede`. Emne og kilde står på `content-small`.
- Det store tal er `strong class="slide-number"` i Condensed 900. Et tal i et `p` står i Archivo (se [Tal og priser](04-skrift.md#tal-og-priser)).
- Logoet er filen `logo.svg` på titelsliden. Figuren starter hvor titlen starter. De andre slides har hverken logo eller figur.
- Kittet har ikke slide-klasserne endnu. Kopiér siden herunder og byg videre. CSS-blokken i `style` er sidens egen.
- Tallet i `@media` er brudpunktet for en telefon (se [Brudpunkter](05-form.md#brudpunkter)). Dér virker en CSS-variabel ikke.
- Tjek siden med `ui-audit --marketing --widths 390,1440 <adresse>`. Den giver 0 fejl ved 390 og 1440 px i lys og mørk visning.

```html
<!doctype html>
<html lang="da">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Oplæg til jeres bestyrelse · Forspring</title>
<link rel="stylesheet" href="/kit/dist/tokens.css">
<link rel="stylesheet" href="/kit/dist/fonts.css">
<link rel="stylesheet" href="/kit/dist/components.css">
<style>
body > footer { margin-block-start: var(--rhythm-section); }
.slides { display: grid; gap: var(--rhythm-flow); margin: 0; padding: 0; list-style: none; }
.slide { aspect-ratio: 16 / 9; min-inline-size: 0; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: var(--rhythm-stack); padding: var(--space-10); border: 1px solid var(--border); border-radius: var(--radius-card); background: var(--background); }
.slide > * { margin: 0; }
.slide h1, .slide-number { font: 900 clamp(var(--text-marketing-h1-min), 7vw, var(--text-marketing-h1))/var(--leading-marketing-h1) var(--font-display); color: var(--foreground); }
.slide h2 { font: 800 clamp(var(--text-marketing-h2-min), 4vw, var(--text-marketing-h2))/var(--leading-marketing-h2) var(--font-display); }
.slide h3 { font: 700 var(--text-marketing-h3)/var(--leading-marketing-h3) var(--font-display); }
.slide p { font-size: var(--text-marketing-lede); line-height: var(--leading-marketing-lede); }
.slide .slide-topic, .slide .slide-source { font-size: var(--text-content-small); line-height: var(--leading-content-small); color: var(--muted-foreground); }
.slide-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--rhythm-flow); align-self: stretch; }
/* Logoets fil har fri plads til venstre: en sjettedel af sin højde. Uden linjen med transform starter figuren til højre for titlen. */
.slide-logo { block-size: var(--space-11); inline-size: auto; transform: translateX(calc(var(--space-11) / -6)); }
@media (max-width: 560px) {
  .slide { padding: var(--space-6); }
  .slide-cols { grid-template-columns: minmax(0, 1fr); }
}
</style>
</head>
<body>
<a class="skip" href="#main">Gå til indhold</a>
<main id="main" class="wrap">
<ul class="slides">
<li class="slide"><p class="slide-topic">Kundeservice</p><h1>Oplæg til jeres bestyrelse</h1><img class="slide-logo" src="/kit/dist/brand/forspring/logo.svg" alt="Forspring" height="44"></li>
<li class="slide"><p class="slide-topic">Svartid</p><h2>Vi svarer jeres kunder når I ikke kan nå det.</h2><p>Tilbuddet er skrevet når I er tilbage på kontoret.</p></li>
<li class="slide"><p class="slide-topic">Plan</p><h2>Start småt eller bredt</h2><div class="slide-cols"><div><h3>Start småt</h3><p>Én opgave i én afdeling.</p></div><div><h3>Start bredt</h3><p>Tre opgaver på én gang.</p></div></div></li>
<li class="slide"><p class="slide-topic">Status</p><strong class="slide-number">41</strong><p>henvendelser i april</p><p class="slide-source">Kilde: Acme A/S, 2026 (eksempeltal)</p></li>
<li class="slide"><p class="slide-topic">Opstart</p><h2>Skal vi begynde i januar?</h2><p>Book et møde.</p></li>
</ul>
</main>
<footer><div class="wrap foot"><a href="https://forspring.ai">forspring.ai</a></div></footer>
</body>
</html>
```

## Oplæg til skærm
Et oplæg fra Forspring starter altid fra skabelonen `brand/templates/slides/`. Den ligger i [kittets repo](https://github.com/forspringai/ui/tree/main/brand/templates/slides) og følger ikke med når kittet installeres. Et nyt oplæg er to kommandoer. Hent en kopi af repoet og kør `pnpm install` først. Tjekket skal også bruge Chromium: `pnpm exec playwright install chromium`.

```sh
pnpm slides new ~/oplaeg/acme --title "Tilbud samme dag"
pnpm slides check ~/oplaeg/acme
```

- `pnpm slides new` laver et oplæg med én slide af hver slags. Skrifter og logoer og farver ligger i mappen. Behold de slides du skal bruge og skriv dem om.
- `pnpm slides check` tegner hver slide i 1920 × 1080 px og gemmer et billede af den. Den fejler når tekst løber ud eller en fil mangler eller en skrift ikke er indlæst.
- Åbn hvert billede før du viser oplægget til nogen.
- Mappen har det format Slides i Claude bruger. En PDF laves derfra.

## Slides i et oplæg
Et oplæg har otte slags slides i 1920 × 1080 px. Hver slide har én klasse på sin `section`. Reglerne ligger i [`brand/templates/slides/deck.css`](https://github.com/forspringai/ui/blob/main/brand/templates/slides/deck.css).

| Klasse | Brug den til |
| --- | --- |
| `deck-cover` | Forsiden. Den er mørk. |
| `deck-section` | Starten på en ny del |
| `deck-steps` | Trin til venstre og kort til højre |
| `deck-flow` | En række trin med pile |
| `deck-diagram` | Kasser og linjer der viser hvordan noget hænger sammen |
| `deck-table` | En tabel. Overskriften står over sin kolonne. |
| `deck-roadmap` | Perioder i rækkefølge |
| `deck-quote` | Et citat og hvem der har sagt det |

- Højst 30 ord på en slide. En tabel eller en plan må have 50. Overskriften og bunden og de små etiketter tæller ikke med.
- Bunden er den samme på hver slide: figur og navn og oplæggets titel og sidetal. En slide om ét produkt har produktets logo og klassen `product-appspring` eller en af de andre. Alle andre slides har Forsprings. På en mørk slide er logoet den fil der har ordet dark i navnet.
- Noter til den der taler står i `aside` sidst i sliden. Hver linje starter med `Sig:` eller `Spørgsmål:` eller `Kilde:` eller `Tid:`. Alle der kan åbne oplægget kan læse dem.

## Side eller oplæg
- Skal det læses på en side på nettet? Brug CSS'en i [Slides på en side](#slides-på-en-side). En slide følger skærmens bredde og bliver højere når teksten fylder mere.
- Skal det vises på en skærm mens nogen taler? Brug skabelonen. En slide har en fast størrelse og teksten skal passe.
- Bland dem ikke. `slide` og `slide-cols` hører til siden. Klasserne der starter med `deck-` hører til oplægget.
