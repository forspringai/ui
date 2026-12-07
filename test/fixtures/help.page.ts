// The page behind test/fixtures/help.html (D-136): ui's help button in a one-row bar, drawn by ui's own helpers so the
// fixture cannot drift from them: test/help.test.ts holds the file equal to this output, and
// `node test/fixtures/help.page.ts > test/fixtures/help.html` writes it again. Invented names.
//
// The page runs the real HELP_SCRIPT. A few lines stand in for the product: with ?state= they give it callbacks and drive
// the panel to one state, so the audit and the screenshots see each state as a person would reach it.
//   (none)        the bar with the help button, nothing configured
//   form          the panel open on "Hvad skete der?"            invalid  Send pressed with no text
//   sent          a send that worked: the confirmation           failed   the intake did not answer (502): the error, the text kept
//   limited       429 with retry_after_s: when to try again      signin   401: sign in again
//   cases         "Mine sager" with three cases                  empty    "Mine sager" with none
//   cases-failed  the list failed                                loading  the list still on its way
//   cases-all     one case of each of the six statuses
// &capture=0 leaves capture() out (no screenshot box), &list=0 leaves list() out (no "Mine sager").

import { pathToFileURL } from "node:url";
import { helpScript, raw, shell, type ShellOptions } from "../../src/html.ts";

const PRODUCT = `<script>
(() => {
  const q = new URLSearchParams(location.search);
  const state = q.get("state");
  if (!state) return;
  const rows = [
    { id: "hel_1", title: "Fakturaen for november viser forkert moms", status: "answered", first_seen: "2026-12-01T09:12:00Z", last_seen: "2026-12-02T14:03:00Z", answer: "Momsen var sat til 0 % på én linje. Vi har rettet den, og fakturaen er sendt igen." },
    { id: "hel_2", title: "Logoet kan ikke uploades", status: "waiting_for_you", first_seen: "2026-12-04T10:00:00Z", last_seen: "2026-12-05T08:30:00Z", answer: "Hvilket filformat har logoet, og hvor stort er det?" },
    { id: "hel_3", title: "Eksporten til regnskab stopper ved 500 rækker", status: "in_progress", first_seen: "2026-12-06T16:40:00Z", last_seen: "2026-12-06T16:40:00Z" },
  ];
  // cases-all: one case of each of the six statuses, the three above and three more.
  const all = [
    { id: "hel_4", title: "Kvitteringen kommer ikke på mail", status: "received", first_seen: "2026-12-07T08:05:00Z", last_seen: "2026-12-07T08:05:00Z" },
    ...rows,
    { id: "hel_5", title: "Siden med priser viser gamle tal", status: "resolved", first_seen: "2026-11-20T11:00:00Z", last_seen: "2026-11-22T09:15:00Z", answer: "Tallene kom fra en gammel kopi. Siden viser nu de nye priser." },
    { id: "hel_6", title: "Spørgsmål om at flytte domænet", status: "closed", first_seen: "2026-11-02T13:30:00Z", last_seen: "2026-11-10T10:00:00Z" },
  ];
  const failures = {
    failed: { ok: false, status: 502, reason: "intake_unavailable", note: "Supporten svarer ikke lige nu." },
    limited: { ok: false, status: 429, reason: "person_rate_limited", note: "Du har sendt mange beskeder på kort tid.", retry_after_s: 1500 },
    signin: { ok: false, status: 401, reason: "not_signed_in", note: "Du er ikke logget ind." },
  };
  forspringHelp.configure({
    submit: () => failures[state] || { ok: true, case_id: "hel_4", created: true },
    list: q.get("list") === "0" ? undefined : () => (state === "empty" ? [] : state === "cases-failed" ? Promise.reject(new Error("offline")) : state === "loading" ? new Promise(() => {}) : state === "cases-all" ? all : rows),
    capture: q.get("capture") === "0" ? undefined : () => "data:image/png;base64,iVBORw0KGgo=",
  });
  document.querySelector("[data-help-open]").click();
  const d = document.getElementById("forspring-help");
  const send = ["sent", "failed", "limited", "signin"].includes(state);
  if (send) d.querySelector("textarea").value = "Jeg trykker Gem på fakturaen, og siden bliver hvid.";
  if (send || state === "invalid") d.querySelector("form").requestSubmit();
  if (["cases", "cases-all", "empty", "cases-failed", "loading"].includes(state)) d.querySelector("[data-help-cases-open]").click();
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
  help: { lang: "da", product: "SiteSpring", org: "Acme Energi og Varme ApS", appVersion: "2026.12.1", signInHref: "/log-ind" },
  body: [raw(`<h1>Fakturaer</h1>`), raw(`<p>Her er organisationens fakturaer for de sidste tolv måneder.</p>`), helpScript(), raw(PRODUCT)],
};

export const helpPage = (): string => `${String(shell(HELP_PAGE))}\n`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.stdout.write(helpPage());
