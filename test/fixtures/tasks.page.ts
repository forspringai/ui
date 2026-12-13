// The pages behind test/fixtures/tasks.da.html and bar-tasks.{en,da}.html (D-143): the "Mine opgaver" list page and the bar with the tasks item,
// drawn by ui's own helpers with stand-in data (no API): test/bar.test.ts holds each file equal to this output, and
// `node test/fixtures/tasks.page.ts` writes them again. The list: six things waiting on one person (two approvals first, then four tasks
// by due date), the type chips and the source chips with their counts (the same 6 as the badge on the bar), and on a phone one chip row
// and a "Kilde" sheet. The bar fixtures carry a count of 120, the widest badge ("99+"). Invented names.

import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { button, chipFilter, dialogScript, dialogTrigger, html, list, raw, sheet, shell, tag, taskRow, type Content, type ShellOptions } from "../../src/html.ts";

const HEAD = raw(`<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">`);

const barOptions = (lang: "da" | "en", count: number, current: boolean): Pick<ShellOptions, "lang" | "product" | "productLabel" | "home" | "favicon" | "head" | "nav" | "products" | "tasks" | "help" | "userMenu" | "oneRow"> => ({
  lang,
  product: "spring",
  productLabel: "Spring",
  home: "#",
  favicon: false,
  head: HEAD,
  oneRow: true,
  nav: { label: lang === "da" ? "Sider" : "Pages", toggle: "Menu", items: [{ label: lang === "da" ? "Hjem" : "Home", href: "#" }, { label: "Holm Snedkeri", href: "#" }, { label: "Helpdesk", href: "#" }] },
  products: { items: [{ name: "Spring", href: "#", current: true }, { name: "FlowSpring", href: "#" }], accountHref: "#" },
  tasks: { count, href: "#", current },
  help: { lang, product: "Spring", org: "Acme", appVersion: "2026.12.1", signInHref: "/log-ind" },
  userMenu: { name: "Maria Kjær", email: "maria@acme.example", accountHref: "#", signOut: { action: "#" } },
});

export const barTasksPage = (lang: "da" | "en"): string =>
  `${String(shell({ ...barOptions(lang, 120, false), title: lang === "da" ? "Hjem" : "Home", body: raw(`<h1>${lang === "da" ? "Hjem" : "Home"}</h1>`) } satisfies ShellOptions))}\n`;

const chips = (label: string, items: [string, number, boolean?][]) =>
  chipFilter({ lang: "da", label, items: items.map(([l, n, on]) => ({ label: l, href: "#", count: n, current: on })) });

const TYPES: [string, number, boolean?][] = [["Alle", 6, true], ["Godkendelser", 2], ["Opgaver", 2], ["Sager", 1], ["Påmindelser", 1]];
const SOURCES: [string, number, boolean?][] = [["Alle", 6, true], ["Holm Snedkeri", 2], ["FlowSpring", 1], ["AppSpring", 1], ["Helpdesk", 1], ["Spring", 1]];

const menu = (): Content => button({ label: "", icon: "more-horizontal", ariaLabel: "Flere handlinger", variant: "ghost", small: true, rowMenu: true, type: "button" });
const decide = { approve: { action: "#" }, reject: { action: "#" } };

export const tasksPage = (): string => {
  const approvals = list(
    [
      taskRow({ lang: "da", id: "t-1", title: "Nyhedsmail til kunder, version 5: sender til 12 kunder", source: "FlowSpring", by: "Foreslået af Maria Kjær i går kl. 16.40", detailHref: "#", flags: tag("Ny modtager siden din sidste godkendelse", "warning"), ...decide }),
      taskRow({ lang: "da", id: "t-2", title: "Ny farve på knapper", source: "AppSpring", by: "Foreslået af en agent i dag kl. 09.12", detailHref: "#", ...decide }),
    ],
    { stack: true },
  );
  const rest = list([
    taskRow({ lang: "da", id: "t-3", title: "Knappen Gem ligner en tom boks", kind: "Sag", source: "Helpdesk", due: { text: "i dag", state: "today" }, high: true, menu: menu() }),
    taskRow({ lang: "da", id: "t-4", title: "Ring til Holm Snedkeri om aftalen", kind: "Opgave", source: "Holm Snedkeri", due: { text: "i morgen" }, menu: menu() }),
    taskRow({ lang: "da", id: "t-5", title: "Send tilbud til Globex", kind: "Opgave", source: "Holm Snedkeri", due: { text: "fre. 11. dec." }, menu: menu() }),
    taskRow({ lang: "da", id: "t-6", title: "Tjek leveringen", kind: "Påmindelse", source: "Spring", due: { text: "man. 14. dec." }, menu: menu() }),
  ]);
  const filters = html`<div class="tasks-filters tasks-wide">${chips("Type", TYPES)}${chips("Kilde", SOURCES)}</div>
<div class="tasks-filters tasks-narrow">${chips("Type", TYPES)}<p class="actions">${dialogTrigger({ dialog: "kilde", href: "#kilde", label: "Kilde", variant: "ghost", small: true })}</p></div>
${sheet({
  id: "kilde",
  title: "Kilde",
  close: "Luk",
  body: html`<div class="filter-groups"><fieldset class="filter-group"><legend class="filter-group-label">Kilde</legend><ul>${SOURCES.map(([l, n, on]) => html`<li><a class="chip" href="#"${raw(on ? ' aria-current="true"' : "")}>${l} <span class="chip-count">${n}</span></a></li>`)}</ul></fieldset></div>`,
  footer: button({ label: "Vis 6 opgaver", type: "submit" }),
  form: { action: "#", method: "get" },
})}`;
  const body = html`<h1>Mine opgaver</h1>
<p class="tasks-lede">Alt der venter på dig, på tværs af dine apps</p>
${filters}
<section class="tasks-section" aria-labelledby="skal-godkendes"><h2 id="skal-godkendes">Skal godkendes</h2>${approvals}</section>
<section class="tasks-section" aria-labelledby="til-dig"><h2 id="til-dig">Til dig</h2>${rest}</section>
${dialogScript()}`;
  const page = String(shell({ ...barOptions("da", 6, true), title: "Mine opgaver", body } satisfies ShellOptions));
  // Page-local CSS: which filter layout shows (the groups at 561 px and over, one chip row and the sheet under), and the page's rhythm in tokens.
  const css = `<style>
.tasks-lede{margin:var(--space-1) 0 var(--space-5);color:var(--muted-foreground)}
.tasks-filters{display:grid;gap:var(--space-3);margin-block-end:var(--space-2)}
.tasks-section{margin-block-start:var(--space-6)}
.tasks-section>h2{margin:0 0 var(--space-2)}
.tasks-narrow{display:none}
@media (max-width:560px){.tasks-wide{display:none}.tasks-narrow{display:grid}}
</style>`;
  return `${page.replace("</head>", `${css}</head>`)}\n`;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dir = new URL("./", import.meta.url);
  writeFileSync(new URL("tasks.da.html", dir), tasksPage());
  for (const l of ["en", "da"] as const) writeFileSync(new URL(`bar-tasks.${l}.html`, dir), barTasksPage(l));
}
