// The approval page (D-148): the partner review's eight points drawn from the kit, with invented data, in Danish and English.
// dist/demo/pages/approval.<lang>.html; a page of its own, kept off the components page so its look (and the visual baselines)
// stay as they are. The audit test runs on it at 390 and 1440, light and dark.
//
// 1 a plain heading and one sentence, the ids under "Tekniske detaljer" (approval({ details }))
// 2 who, when, expires in 7 days (approval's facts)
// 3 the warning that stored data changes (approval's effects, tone warning)
// 4 "Nyt 3" / "Ændret 2", one human line each (approval({ changes: { groups } }))
// 5 approve and put live / reject (approval's buttons)
// 6 who approves (segmented())
// 7 the versions, the one in production tagged, "Gå tilbage hertil" (revisions())
// 8 "Live nu" with "Fortryd" (approval({ outcome: { label, undo } }))

import { approval, button, card, html, revisions, segmented, type Html, type Lang } from "../src/html.ts";

const W = {
  da: {
    h1: "Godkendelser",
    lede: "Ændringer, som Spring har gjort klar, og som venter på, at nogen godkender dem.",
    title: "Spring vil opdatere appen Ordrer",
    summary: "Aktivitet får to nye felter, en side kommer til, og to ting skifter navn. Forslaget er klar til at gå i drift.",
    by: "Maria Kexample",
    expires: "om 7 dage",
    newLabel: "Nyt",
    changedLabel: "Ændret",
    added: [
      { name: "Aktivitet", line: "får felterne Ansvarlig og Kilde-id" },
      { name: "Kvalitet", line: "en ny liste med tjek før levering" },
      { name: "Kunder", line: "en ny side med kundens ordrer" },
    ],
    changed: [
      { name: "Ordrer", line: "status Sendt hedder nu Afsendt" },
      { name: "Forside", line: "viser de nyeste ordrer først" },
    ],
    effects: [
      { text: "Ændrer gemte data: 1.248 ordrer får den nye status", tone: "warning" as const },
      { text: "Kan fortrydes i 30 minutter" },
    ],
    ids: [
      { label: "Forslag", value: "prop_7f3a91" },
      { label: "Ændringssæt", value: "cs_2041" },
      { label: "App", value: "app_orders" },
    ],
    approve: "Godkend og sæt i drift",
    whoTitle: "Hvem godkender",
    whoText: "Gælder alle forslag til appen Ordrer.",
    whoLegend: "Hvem må godkende",
    who: [
      { value: "me", label: "Kun mig" },
      { value: "admins", label: "Ejere og administratorer" },
      { value: "anyone", label: "Alle med adgang" },
    ],
    save: "Gem",
    versions: "Tidligere versioner",
    v: (n: number) => `Version ${n}`,
    vMeta: ["Mette Kexample · 10. dec. kl. 14.02", "Spring for Maria Kexample · 8. dec. kl. 09.41", "Jonas Hexample · 2. dec. kl. 16.10"],
    after: "Efter godkendelse",
    live: "Live nu",
    note: "Ændringen er i drift. Du kan fortryde den i 30 minutter.",
  },
  en: {
    h1: "Approvals",
    lede: "Changes Spring has prepared that wait for someone to approve them.",
    title: "Spring wants to update the app Orders",
    summary: "Activity gets two new fields, a page is added and two things are renamed. The proposal is ready to go live.",
    by: "Maria Kexample",
    expires: "in 7 days",
    newLabel: "New",
    changedLabel: "Changed",
    added: [
      { name: "Activity", line: "gets the fields Owner and Source id" },
      { name: "Quality", line: "a new list of checks before delivery" },
      { name: "Customers", line: "a new page with the customer's orders" },
    ],
    changed: [
      { name: "Orders", line: "the status Sent is now called Shipped" },
      { name: "Home", line: "shows the newest orders first" },
    ],
    effects: [
      { text: "Changes stored data: 1,248 orders get the new status", tone: "warning" as const },
      { text: "Can be undone for 30 minutes" },
    ],
    ids: [
      { label: "Proposal", value: "prop_7f3a91" },
      { label: "Change set", value: "cs_2041" },
      { label: "App", value: "app_orders" },
    ],
    approve: "Approve and put live",
    whoTitle: "Who approves",
    whoText: "Applies to every proposal for the app Orders.",
    whoLegend: "Who may approve",
    who: [
      { value: "me", label: "Only me" },
      { value: "admins", label: "Owners and admins" },
      { value: "anyone", label: "Anyone with access" },
    ],
    save: "Save",
    versions: "Earlier versions",
    v: (n: number) => `Version ${n}`,
    vMeta: ["Mette Kexample · 10 Dec, 14:02", "Spring for Maria Kexample · 8 Dec, 09:41", "Jonas Hexample · 2 Dec, 16:10"],
    after: "After approval",
    live: "Live now",
    note: "The change is live. You can undo it for 30 minutes.",
  },
} as const;

const FIELDS = { csrf: "demo", proposal: "prop_7f3a91" };

export function approvalPageBody(lang: Lang): Html {
  const w = W[lang];
  const common = {
    lang,
    agent: "Spring",
    onBehalfOf: w.by,
    headingLevel: 2 as const,
    title: w.title,
    summary: w.summary,
    changes: { groups: [{ label: w.newLabel, items: [...w.added] }, { label: w.changedLabel, items: [...w.changed] }] },
    effects: [...w.effects],
    details: { items: [...w.ids] },
    approve: { label: w.approve, action: "#", fields: FIELDS },
    reject: { action: "#", fields: FIELDS },
  };
  const waiting = approval({ ...common, id: "proposal-2041", expires: { at: new Date(Date.UTC(2026, 11, 17, 13, 0)), label: w.expires } });
  const who = card(
    html`<h2>${w.whoTitle}</h2><p>${w.whoText}</p><form method="post" action="#"><input type="hidden" name="csrf" value="demo">${segmented({ name: "approver", legend: w.whoLegend, value: "admins", options: [...w.who] })}<div class="actions">${button({ label: w.save, variant: "ghost" })}</div></form>`,
  );
  const history = html`<section><h2>${w.versions}</h2>${revisions({
    lang,
    id: "versions",
    items: [
      { title: w.v(12), meta: w.vMeta[0], current: true },
      { title: w.v(11), meta: w.vMeta[1], restore: { action: "#", fields: { csrf: "demo", version: "11" } } },
      { title: w.v(10), meta: w.vMeta[2], restore: { action: "#", fields: { csrf: "demo", version: "10" } } },
    ],
  })}</section>`;
  const live = approval({
    ...common,
    id: "proposal-2040",
    headingLevel: 3,
    outcome: { status: "approved", label: w.live, at: new Date(Date.UTC(2026, 11, 10, 13, 2)), undo: { action: "#", fields: FIELDS }, note: w.note },
  });
  return html`<h1>${w.h1}</h1><p class="lede">${w.lede}</p>${waiting}${who}${history}<section><h2>${w.after}</h2>${live}</section>`;
}
