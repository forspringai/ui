---
title: Til AI-agenter
lede: Giv agenten SKILL.md. Den kan bygge en side og selv finde sine fejl.
---
Arbejdsgangen står i `SKILL.md`. Kort:
1. Find opgaven og start fra den nærmeste side.
2. Link tokens og brug kun rollerne.
3. Tag logoet fra filerne. Tegn det aldrig.
4. Skriv teksten efter reglerne i denne bog.
5. Kør tjekket og ret alt. Tjekket er `forspring-ui-audit`. Er du uenig i en melding så meld den. Slå den ikke fra.
6. Se siden ved 390 og 1440 pixels i lys og mørk visning.
7. Gå de manuelle regler igennem.

Spørg et menneske om: ny farve, nyt logo, nyt produktnavn, priser og kundenavne.

## Regler og filer
Hver regel har et navn og en status i `rules.json`. Rækken Findes af tjekket viser om audit kan finde den. Resten skal et menneske eller en agent se efter.
