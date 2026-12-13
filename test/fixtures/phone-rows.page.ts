// The page behind test/fixtures/phone-rows.html (D-132; ticks rsz, olx; the account's phone-width reach-ins), drawn by
// ui's own helpers so the fixture cannot drift from them: test/bar.test.ts holds the file equal to this output, and
// `node test/fixtures/phone-rows.page.ts > test/fixtures/phone-rows.html` writes it again.
// The three phone-width options together: bar({ oneRow }) with a long org name beside the brand and the avatar,
// list(items, { stack }) for the rows that need the person, and a default list() row whose name is a long tag beside a
// button (the olx case). A tag outside a list row stays one line. Invented names.

import { pathToFileURL } from "node:url";
import { button, list, raw, shell, tag, type ShellOptions } from "../../src/html.ts";

const accept = (label: string, small = true) => raw(`<form class="inline" method="post" action="#">${button({ label, small, type: "submit" })}</form>`);

export const PHONE_ROWS: ShellOptions = {
  lang: "da",
  title: "Overblik",
  productLabel: "konto",
  home: "#",
  favicon: false,
  oneRow: true,
  head: raw(`<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">
<style>
main#main > * { margin-block: 0; }
main#main > * + * { margin-block-start: var(--space-6); }
</style>`),
  org: {
    current: { slug: "fjeldstue", name: "Fjeldstue Bageri og Konditori ApS", role: "owner" },
    orgs: [
      { slug: "fjeldstue", name: "Fjeldstue Bageri og Konditori ApS", role: "owner", href: "#" },
      { slug: "solsikke", name: "Solsikke Revision", role: "admin", href: "#" },
    ],
  },
  userMenu: { name: "Karen Holm", email: "karen@example.com", accountHref: "#", signOut: { action: "#" } },
  body: [
    raw(`<h1>Overblik</h1>`),
    raw(`<section id="attention"><h2>Kræver din handling</h2>`),
    list(
      [
        { name: tag("Vilkår og databehandleraftale: Fjeldstue Bageri og Konditori ApS", "primary"), meta: "Læs og accepter de nye vilkår, før 1. januar 2027", action: accept("Læs og accepter") },
        { name: "Betalingskortet udløber", meta: "Kortet, der slutter på 4242, udløber 31. december 2026", action: button({ label: "Skift kort", href: "#", variant: "ghost", small: true }) },
      ],
      { stack: true },
    ),
    raw(`</section>`),
    raw(`<section id="orgs"><h2>Dine organisationer</h2>`),
    list([
      { name: tag("Vilkår og databehandleraftale: Solsikke Revision", "primary"), meta: "Som ejer accepterer du på organisationens vegne de nye vilkår (version 2026-11).", action: accept("Acceptér", false) },
      { name: "Kildevæld Bryghus", meta: "Medlem siden marts 2025", action: button({ label: "Åbn", href: "#", variant: "ghost", small: true }) },
    ]),
    raw(`</section>`),
    raw(`<p id="status">Abonnement: ${String(tag("Aktiv og betalt for hele 2027", "success"))}</p>`),
  ],
};

export const phoneRowsPage = (): string => `${String(shell(PHONE_ROWS))}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.stdout.write(phoneRowsPage());
