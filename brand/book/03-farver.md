---
title: Papir og blæk og én farve ad gangen
lede: Forspring er papir og blæk. Blå viser hvor man skal trykke. Produktfarverne kommer frem når vi taler om et produkt.
hero: colors
menu: Farver
---
| Navn | Rolle | Bruges til |
| --- | --- | --- |
| Papir | `background` | Sidens grund |
| Kortflade | `card` | Kort og felter |
| Blæk | `foreground` | Tekst og logo |
| Blå | `primary` | Handling |

Farvekoderne i lys og mørk visning står ved hver rolle under [Farvernes roller](#farvernes-roller).

## Store farveflader
Forsider og plakater må have hele fladen i én farve. Figuren og teksten står i `--primary-foreground`: hvid i lys visning og blæk i mørk. Skærme i apps er stadig rolige.

:::sample poster
:::

Kontrast for figur og tekst på produktets farve (lys visning / mørk visning): Spring {{contrast:spring}} / {{contrast:spring:dark}}, SiteSpring {{contrast:sitespring}} / {{contrast:sitespring:dark}}, DataSpring {{contrast:dataspring}} / {{contrast:dataspring:dark}}, AppSpring {{contrast:appspring}} / {{contrast:appspring:dark}}, FlowSpring {{contrast:flowspring}} / {{contrast:flowspring:dark}}, PulseSpring {{contrast:pulsespring}} / {{contrast:pulsespring:dark}}. Almindelig tekst skal have mindst 4,5.

## Farvernes roller
Skriv rollens navn i koden og aldrig en hexkode. Så virker siden både lys og mørk. Uden `data-theme` følger siden brugerens system. `data-theme="dark"` på `html` låser den i mørk visning.

Produktets farve kommer fra `data-product` på `html`, for eksempel `data-product="sitespring"`. Forspring blå er ingen `data-product`. Det gælder Forsprings egne sider og en side for noget der ikke er et af de seks produkter. Find aldrig selv på en værdi.

{{table:roles}}

## Status
Fire toner. En neutral besked er grå med ordet Bemærk. I koden hedder den `notice({ tone: 'info' })`. Farverollen `--info` er noget andet: den er blå og hører ikke til beskederne. Udført er grøn. Advarsel er gul. Fejl er rød. Status har altid et ord. Et ikon kan komme med. Aldrig kun farve.

:::sample notice
:::

Advarsel er den ene tone med fyldt flade. De andre er lette toner.

## Diagramfarver
Otte farver. Brug dem i rækkefølge fra venstre. En serie kendes også på lysstyrke og aldrig kun på farve.

{{table:chart}}
