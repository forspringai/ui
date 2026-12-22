---
title: Tilgængelighed
lede: WCAG 2.2 AA på alle flader i både lys og mørk visning.
hero: access
---
## Kontrast
- Tekst har mindst 4,5 i kontrast. Figurer og andre grafiske dele mindst 3.
- Feltkanten har mindst 3 i kontrast mod sin flade i både lys og mørk visning. Et felt kendes stadig på sin etiket og ikke kun på kanten.
- Links i løbende tekst er understreget.

:::sample contrast
:::

## Status
- Status har altid et ord. En besked har også et ikon. Aldrig kun farve.
- Intet en person har brug for står kun i en tooltip.

:::sample status
:::

## Mål, fokus og bevægelse
- Mål er mindst 24 px.
- På skærme til og med {{breakpoint:phone}} er hovedkontroller mindst {{control:touch}} høje.
- Fokus er altid synligt og tegnes med `--ring`.
- Det første link på siden går direkte til indholdet.
- Bevægelse slås fra når brugeren har bedt om det.

:::sample targets
:::

## Overskrifter og diagrammer
- Overskrifter står i rækkefølge. Én h1 pr. side.
- Hvert diagram har en tekst eller en tabel ved siden af.
