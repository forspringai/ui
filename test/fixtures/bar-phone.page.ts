// The page behind test/fixtures/bar-phone.en.html and bar-phone.da.html (D-141): an app's bar with every item a product
// puts in it (the app's wordmark, the product switcher, the help button, the person), drawn by ui's own helpers with no
// oneRow option, so the fixture cannot drift from them: test/bar.test.ts holds each file equal to this output, and
// `node test/fixtures/bar-phone.page.ts en > test/fixtures/bar-phone.en.html` writes it again. Invented names.

import { pathToFileURL } from "node:url";
import { raw, shell, type ShellOptions } from "../../src/html.ts";

export const barPhonePage = (lang: "da" | "en"): string =>
  `${String(
    shell({
      lang,
      title: "Pages",
      product: "sitespring",
      productLabel: "SiteSpring",
      app: { name: "SiteSpring" },
      home: "#",
      favicon: false,
      head: raw(`<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">`),
      products: { items: [{ name: "SiteSpring", href: "#", current: true }, { name: "DataSpring", href: "#" }], accountHref: "#" },
      userMenu: { name: "Karen Holm", email: "karen@example.com", accountHref: "#", signOut: { action: "#" } },
      help: { lang, product: "SiteSpring", appVersion: "2026.12.1", signInHref: "/log-ind" },
      body: [raw(`<h1>Pages</h1>`)],
    } satisfies ShellOptions),
  )}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.stdout.write(barPhonePage(process.argv[2] === "da" ? "da" : "en"));
