// The page behind test/fixtures/help.html (D-136): ui's help button in a one-row bar, drawn by ui's own helpers so the
// fixture cannot drift from them: test/help.test.ts holds the file equal to this output, and
// `node test/fixtures/help.page.ts > test/fixtures/help.html` writes it again. Invented names.
//
// The page runs the real HELP_SCRIPT. A few lines stand in for the product: with ?state= they give it callbacks and drive
// the panel to one state, so the audit and the screenshots see each state as a person would reach it.
//   (none)        the bar with the help button, nothing configured
//   form          the panel open on "Hvad skete der?"            invalid  Send pressed with no text
//   sent          a send that worked: the confirmation           failed   a send that failed: the error, the text kept
//   cases         "Mine sager" with three cases                  empty    "Mine sager" with none
//   cases-failed  the list failed                                loading  the list still on its way
// &capture=0 leaves capture() out (no screenshot box), &list=0 leaves list() out (no "Mine sager").

import { pathToFileURL } from "node:url";
import { helpScript, raw, shell, type ShellOptions } from "../../src/html.ts";

const PRODUCT = `<script>
(() => {
  const q = new URLSearchParams(location.search);
  const state = q.get("state");
  if (!state) return;
  const rows = [
    { title: "Fakturaen for november viser forkert moms", status: "Under behandling", href: "#sag-1" },
    { title: "Logoet kan ikke uploades", status: "Venter på dig", href: "#sag-2" },
    { title: "Eksporten til regnskab stopper ved 500 rækker", status: "Løst" },
  ];
  forspringHelp.configure({
    submit: () => (state === "failed" ? Promise.reject(new Error("offline")) : Promise.resolve()),
    list: q.get("list") === "0" ? undefined : () => (state === "empty" ? [] : state === "cases-failed" ? Promise.reject(new Error("offline")) : state === "loading" ? new Promise(() => {}) : rows),
    capture: q.get("capture") === "0" ? undefined : () => "data:image/png;base64,iVBORw0KGgo=",
  });
  document.querySelector("[data-help-open]").click();
  const d = document.getElementById("forspring-help");
  if (state === "sent" || state === "failed") d.querySelector("textarea").value = "Jeg trykker Gem på fakturaen, og siden bliver hvid.";
  if (state === "sent" || state === "failed" || state === "invalid") d.querySelector("form").requestSubmit();
  if (["cases", "empty", "cases-failed", "loading"].includes(state)) d.querySelector("[data-help-cases-open]").click();
})();
</script>`;

export const HELP_PAGE: ShellOptions = {
  lang: "da",
  title: "Fakturaer",
  product: "sitespring",
  productLabel: "SiteSpring",
  home: "#",
  favicon: false,
  oneRow: true,
  head: raw(`<link rel="stylesheet" href="/dist/tokens.css">
<link rel="stylesheet" href="/dist/fonts.css">
<link rel="stylesheet" href="/dist/components.css">`),
  org: {
    current: { slug: "acme", name: "Acme Energi og Varme ApS", role: "owner" },
    orgs: [
      { slug: "acme", name: "Acme Energi og Varme ApS", role: "owner", href: "#" },
      { slug: "globex", name: "Globex Revision", role: "admin", href: "#" },
    ],
  },
  userMenu: { name: "Karen Holm", email: "karen@example.com", accountHref: "#", signOut: { action: "#" } },
  help: { lang: "da", product: "SiteSpring", org: "Acme Energi og Varme ApS", appVersion: "2026.12.1" },
  body: [raw(`<h1>Fakturaer</h1>`), raw(`<p>Her er organisationens fakturaer for de sidste tolv måneder.</p>`), helpScript(), raw(PRODUCT)],
};

export const helpPage = (): string => `${String(shell(HELP_PAGE))}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.stdout.write(helpPage());
