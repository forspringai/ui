// The page behind test/fixtures/bar-one-look.{en,da}.html (D-142): an app's bar as a product draws it on a phone (the report of 9 Dec 2026):
// a long app name, a burger and an org chip as the product's own ghost icon buttons in `controls`, its apps icon as a bare icon
// button, ui's help button and the person. On 0.107.2 the burger and the chip were boxed, the apps icon was not, the avatar was a
// disc, and the bar ran past a 320 to 390 px window. Drawn by ui's own helpers so the fixture cannot drift: test/bar.test.ts holds each file equal to this output,
// and `node test/fixtures/bar-one-look.page.ts da > test/fixtures/bar-one-look.da.html` writes it again. Invented names.

import { pathToFileURL } from "node:url";
import { button, raw, shell, type ShellOptions } from "../../src/html.ts";

const WORDS = {
  da: { menu: "Menu", more: "Flere handlinger", apps: "Apps", org: "Skift organisation: Acme Support", title: "Sager" },
  en: { menu: "Menu", more: "More actions", apps: "Apps", org: "Switch organisation: Acme Support", title: "Cases" },
} as const;

export const barOneLookPage = (lang: "da" | "en"): string => {
  const w = WORDS[lang];
  return `${String(
    shell({
      lang,
      title: w.title,
      product: "sitespring",
      productLabel: "Acme CRM Support",
      app: { name: "Acme CRM Support" },
      home: "#",
      favicon: false,
      head: raw(`<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">`),
      oneRow: true,
      controls: [
        button({ label: "", icon: "menu", ariaLabel: w.menu, variant: "ghost", type: "button" }),
        raw(`<button type="button" class="ghost icon-only" aria-label="${w.org}">A</button>`),
        button({ label: "", icon: "layout-dashboard", ariaLabel: w.apps, bare: true, type: "button" }),
      ],
      userMenu: { name: "Karen Holm", email: "karen@example.com", accountHref: "#", signOut: { action: "#" } },
      help: { lang, product: "Acme CRM Support", appVersion: "2026.12.1", signInHref: "/log-ind" },
      body: [raw(`<h1>${w.title}</h1>`), button({ label: "", icon: "more-horizontal", ariaLabel: w.more, pageMenu: true, type: "button" })],
    } satisfies ShellOptions),
  )}\n`;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.stdout.write(barOneLookPage(process.argv[2] === "da" ? "da" : "en"));
