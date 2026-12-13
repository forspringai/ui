// The page behind test/fixtures/filter-sheet.html (D-139): the phone filter's kit pieces drawn by ui's own helpers: a one-line .chip-row of the
// active filters (all six filled, as the six marked chips in the groups and the badge's 6 say), the Filter button (a small button with a .badge count), and the sheet() with .filter-groups, a label above each group's
// chips, and a footer. `node test/fixtures/filter-sheet.page.ts` writes it again. ?open opens the sheet. Invented names.
import { writeFileSync } from "node:fs";
import { button, html, sheet } from "../../src/html.ts";

const chips = (labels: string[], current = "") => html`<ul>${labels.map((l) => html`<li><a class="chip" href="#"${current === l ? html` aria-current="true"` : ""}>${l}</a></li>`)}</ul>`;
const group = (label: string, labels: string[], current?: string) => html`<fieldset class="filter-group"><legend class="filter-group-label">${label}</legend>${chips(labels, current)}</fieldset>`;

const body = html`<div class="filter-groups">
  ${group("Period", ["Today", "This week", "This month", "Last quarter", "This year"], "This week")}
  ${group("Status", ["Open", "In progress", "Waiting for you", "Done", "Cancelled"], "Open")}
  ${group("Owner", ["Ann", "Bo", "Carla", "Dev team", "Unassigned"], "Ann")}
  ${group("Customer", ["Acme Energi", "Globex Snedkeri", "Holm Bageri", "Initech A/S", "Umbrella ApS"], "Acme Energi")}
  ${group("Priority", ["Low", "Normal", "High", "Urgent"], "Urgent")}
  ${group("Source", ["Email", "Phone", "Web form", "Meeting"], "Email")}
</div>`;

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The phone filter: sheet, filter groups, chip row, badge</title>
<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">
<style>
main > :where(:not(dialog)) { margin-block: 0; }
main > :where(:not(dialog)) + :where(:not(dialog)) { margin-block-start: var(--space-6); }
</style>
<!-- Written by filter-sheet.page.ts from ui's helpers (D-139). -->
</head>
<body>
<main class="wrap">
  <h1>Acme tasks</h1>
  <p class="actions"><button type="button" class="small" id="filter-open">Filter <span class="badge" id="count">6</span></button><button type="button" class="small ghost" id="none">Sort <span class="badge" data-count="0" id="zero">0</span></button></p>
  <ul class="chip-row" id="row" aria-label="Active filters">${["This week", "Open", "Ann", "Acme Energi", "Urgent", "Email"].map((c) => `<li><a class="chip" href="#" aria-current="true">${c}</a></li>`).join("")}</ul>
  <p>The list under the filter.</p>
  ${sheet({ id: "filter", title: "Filter", close: "Close", body, footer: html`${button({ label: "Show 12 tasks", type: "button" })}${button({ label: "Clear all", variant: "ghost", type: "button" })}`, form: { action: "#", method: "get" } })}
</main>
<script>
document.getElementById("filter-open").addEventListener("click", () => document.getElementById("filter").showModal());
if (location.search.includes("open")) document.getElementById("filter").showModal();
</script>
</body>
</html>
`;
writeFileSync(new URL("./filter-sheet.html", import.meta.url), page);
