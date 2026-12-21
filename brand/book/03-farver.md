---
title: Papir og blæk og én farve ad gangen
lede: Forspring er papir og blæk. Blå viser hvor man skal trykke. Produktfarverne kommer frem når vi taler om et produkt.
hero: colors
---
| Navn | Rolle | Bruges til | Lys | Mørk |
| --- | --- | --- | --- | --- |
| Papir | `background` | Sidens grund | `{{color:background:light}}` | `{{color:background:dark}}` |
| Kortflade | `card` | Kort og felter | `{{color:card:light}}` | `{{color:card:dark}}` |
| Blæk | `foreground` | Tekst og logo | `{{color:foreground:light}}` | `{{color:foreground:dark}}` |
| Blå | `primary` | Handling | `{{color:primary:light}}` | `{{color:primary:dark}}` |

## Store farveflader
Forsider og plakater må have hele fladen i én farve. Figuren og teksten står i `--primary-foreground`: hvid i lys visning og blæk i mørk. Skærme i apps er stadig rolige.

:::sample poster
:::

Kontrast for figur og tekst på produktets farve (lys visning / mørk visning): Spring {{contrast:spring}} / {{contrast:spring:dark}}, SiteSpring {{contrast:sitespring}} / {{contrast:sitespring:dark}}, DataSpring {{contrast:dataspring}} / {{contrast:dataspring:dark}}, AppSpring {{contrast:appspring}} / {{contrast:appspring:dark}}, FlowSpring {{contrast:flowspring}} / {{contrast:flowspring:dark}}, PulseSpring {{contrast:pulsespring}} / {{contrast:pulsespring:dark}}. Almindelig tekst skal have mindst 4,5.

## Farvernes roller
Skriv rollens navn i koden og aldrig en hexkode. Så virker siden både lys og mørk. Mørk visning sættes med `data-theme="dark"` på `html`.

{{table:roles}}

## Status
Fire toner. En neutral besked er grå med ordet Bemærk. Den er tonen `info` i kittets `notice()` og bruger ikke den blå rolle `info`. Udført er grøn. Advarsel er gul. Fejl er rød. Status har altid et ord. Et ikon kan komme med. Aldrig kun farve.

:::sample notice
:::

Advarsel er den ene tone med fyldt flade. De andre er lette toner.

## Diagramfarver
Otte farver. Brug dem i rækkefølge fra venstre. En serie kendes også på lysstyrke og aldrig kun på farve.

{{table:chart}}
