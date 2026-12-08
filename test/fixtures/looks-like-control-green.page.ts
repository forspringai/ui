// Writes looks-like-control-green.html from ui's own helpers: orgBadge, a tag, a chip, a card, a button and a link, none a false positive.
import { writeFileSync } from "node:fs";
import { button, orgBadge, tag, html } from "../../src/html.ts";

const body = html`<main>
  <h1>Acme header</h1>
  <p id="mark">${orgBadge("Acme Energi")} ${tag("Ny", "primary")} <a class="chip" href="#">Open</a></p>
  <div class="card" id="card"><p>A card has the card's radius, not the button's.</p></div>
  <p>${button({ label: "Save", type: "button" })} ${button({ label: "", icon: "menu", ariaLabel: "Menu", bare: true, type: "button" })} <a class="button ghost small" href="#">Open</a></p>
  <span class="tag" id="label">Neutral label</span>
</main>`;
const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>looks-like-control: ui's own marks and labels</title>
<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">
<!-- D-138: written by looks-like-control-green.page.ts from ui's helpers. -->
</head>
<body>
${body}
</body>
</html>
`;
writeFileSync(new URL("./looks-like-control-green.html", import.meta.url), page);
