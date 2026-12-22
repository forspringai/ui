---
title: Farver
lede: Papir og blæk og én farve ad gangen. Blå viser hvor man skal trykke. Produktfarverne kommer frem når vi taler om et produkt.
hero: colors
---
| Navn | Rolle | Bruges til |
| --- | --- | --- |
| Papir | `background` | Sidens grund |
| Kortflade | `card` | Kort og felter |
| Blæk | `foreground` | Tekst og logo |
| Blå | `primary` | Handling |

Farvekoderne i lys og mørk visning står ved hver rolle under [Farvernes roller](#farvernes-roller).

## Store farveflader
Forsider og plakater må have hele fladen i én farve. Hele logoet og teksten står i `--primary-foreground`: hvid i lys visning og blæk i mørk. Figuren står ikke alene her (se [Én figur og ét navn](01-figur.md#hvornår-figuren-står-alene)). Skærme i apps er stadig rolige.

:::sample poster
:::

Kontrast for logo og tekst på produktets farve (lys visning / mørk visning): Spring {{contrast:spring}} / {{contrast:spring:dark}}, SiteSpring {{contrast:sitespring}} / {{contrast:sitespring:dark}}, DataSpring {{contrast:dataspring}} / {{contrast:dataspring:dark}}, AppSpring {{contrast:appspring}} / {{contrast:appspring:dark}}, FlowSpring {{contrast:flowspring}} / {{contrast:flowspring:dark}}, PulseSpring {{contrast:pulsespring}} / {{contrast:pulsespring:dark}}. Almindelig tekst skal have mindst 4,5.

## Farvernes roller
Skriv rollens navn i koden og aldrig en hexkode. Så virker siden både lys og mørk. Uden `data-theme` følger siden brugerens system. `data-theme="dark"` på `html` låser den i mørk visning.

Produktets farve kommer fra `data-product` på `html`, for eksempel `data-product="sitespring"`. Uden `data-product` er siden Forsprings blå. Det gælder Forsprings egne sider og en side for noget der ikke er et af de seks produkter. Find aldrig selv på en værdi.

{{table:roles}}

## Status
Fire toner. En neutral besked har ingen farve og ordet Bemærk. I koden hedder den `notice({ tone: 'info' })`. Farverollen `--info` er noget andet: den er blå og hører ikke til beskederne. Udført er grøn. Advarsel er mørk gul i lys visning og klar gul i mørk. Fejl er rød. Status har altid et ord. En besked har også et ikon. Aldrig kun farve.

:::sample notice
:::

Advarsel er den ene tone med fyldt flade. De andre er lette toner.

En tilstand har samme farve alle steder på siden. Grøn er en god afslutning. Gul er noget en person skal se på. Rød er noget der er gået galt. Mærket er gråt når ingen af de tre passer. I en række af trin viser et flueben en god afslutning og et kryds en dårlig. Ordet står der altid.

## Diagramfarver
Otte farver. Brug dem i rækkefølge fra venstre. En serie kendes også på sin etiket, sin streg eller sit mærke og aldrig kun på farve.

{{table:chart}}
