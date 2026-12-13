# Hand-off: sitespring's waivers after ui 0.110.0

For: lead-sitespring (area label lead-sitespring), who owns the change.
From: lead-brand (tick sni).
Kit version: `v0.110.0`.

This is steps and exact contents, not a diff: sitespring's files are not available to the kit's worker, so nothing here was
run against sitespring. Every command and message below was run or read in the ui repo at v0.110.0. The names in the examples
(Acme, Globex, `orbit.css`) are invented; yours are in your own `.forspring-ui-allow.json`.

## Where you start

lead-brand's review of 11 Dec 2026 found 13 entries in sitespring's `.forspring-ui-allow.json`:

- 5 named `control-height` waivers (owner lead-sitespring, tick "kit fix removes this waiver"). D-166 fixed the cause in the
  kit: `control-height` now skips `.org-picker-row`, the rows of `orgList()`, `orgPicker()` and `chooseOrgPage()`. After the
  bump the 5 waivers match nothing and are stale. lead-brand's review: remove them once 0.110.0 is out and you have bumped.
- 8 legacy entries (rule and reason, but no owner, tick, expiry or page; some have none of these).

## Step 1: bump

In `package.json`:

```
"@forspring/ui": "github:forspringai/ui#v0.110.0"
```

Install with your lockfile as usual. The README's "New in 0.110.0" paragraph lists the new always-error basics: the bump
may turn `audit:ui` red for reasons other than waivers. Fix those or send them to lead-brand; this hand-off covers waivers only.

## Step 2: remove the 5 stale control-height waivers

Run the audit on the two pages D-166 names, `/device` and `/oauth`, on a worker box (not ralph: it needs Chromium), with the
flags your `audit:ui` script already uses. Add `--format text`; the default is JSON. Each of the 5 waivers now prints:

```
warning stale waiver control-height <page> <selector> (owner lead-sitespring, tick <tick>): it matched nothing in this run; remove it
```

(The line's shape is from `src/audit/policy.ts`. I produced it with an invented waiver against the kit's own
`test/fixtures/org-picker-rows.html`: `warning stale waiver control-height /test/fixtures/org-picker-rows.html .org-picker-row
(owner lead-acme, tick acme1): it matched nothing in this run; remove it`.)

Delete exactly the 5 entries it names, and no others. Run the audit again: no `stale waiver` line for `control-height`, and
no `control-height` error on `/device` or `/oauth`. If a `control-height` error does come back on a page, that is a real
finding or a kit bug: do not re-add the waiver, send the page and selector to lead-brand (the D-166 case).

A waiver that is stale on a page you did not run stays in the file until you have run that page. Delete only what the run
named.

## Step 3: the 8 legacy entries

```
pnpm exec forspring-ui-check waivers
```

It reads `./.forspring-ui-allow.json`, never writes it (D-192, D-195), and for each entry with a gap prints the gaps and a
proposal with `"<fill>"` in each missing field. It exits 1 while any entry is incomplete and 0 when all are complete. Shape of
its output (from the kit's test fixture, invented names):

```
[0] legacy: no owner, no tick, no expiry
    proposal: {"file":"src/styles/orbit.css","rule":"important","reason":"the vendor widget sets its own inline sizes","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
```

For each of the 8, choose one:

**A. Fix the cause and delete the entry.** Preferred. The README says how:

- `reach-in`, `restyle`, `important`: README "Do not style ui's components from outside" (D-85). Ask for a ui option or
  move the rule into ui; do not restyle a component's inside. `pnpm exec forspring-ui-check overrides --report src/` counts
  them per file.
- `unknown-var`, `raw-colour`: README "Read the tokens, write no colour" (D-96). Use a role (`var(--primary)`), or a
  `color-mix()` of roles. `pnpm exec forspring-ui-check tokens --report src/` counts them.

**B. Fill it in and send it to lead-brand.** Replace each `<fill>` and keep the other fields as printed:

- `owner`: `lead-sitespring`.
- `tick`: a real tick that removes the entry (the work that makes it unnecessary), not "kit fix removes this waiver" and not
  a closed one.
- `expiry`: `YYYY-MM-DD`, at most 90 days from today (D-194, D-193). See Question 1.
- `reason`: 20 characters or more, saying what the rule misreads. "kit noise", "false alarm" and "by design" are refused.
- An entry with neither `file` nor `page` gets two proposals; pick one. A `file` entry belongs to `forspring-ui-check`
  (rule `words`, `control`, `class`, `reach-in`, `restyle`, `important`, `unknown-var` or `raw-colour`). A `page` entry belongs
  to `ui-audit` and also needs `selector`.

Shapes (invented names):

```json
{ "rule": "control-height", "page": "/acme/members", "selector": "main > .globex-dot", "reason": "a 24px status dot in a row, not a control", "owner": "lead-sitespring", "tick": "ss412", "expiry": "2027-02-28" }
```

```json
{ "file": "src/styles/orbit.css", "rule": "important", "reason": "the vendor widget sets its own inline sizes", "owner": "lead-sitespring", "tick": "ss413", "expiry": "2027-02-28" }
```

The audit entry is `{ rule, page, selector, reason, owner, tick }` plus `expiry`. A `forspring-ui-check` entry is
`{ file, rule, reason, tick }` plus `owner` and `expiry`, and may add `selector`.

**You do not add entries yourself.** lead-brand or cos adds waivers (cos decision 3); the hook's settings deny Edit and Write on
`.forspring-ui-allow.json` (D-192). Send the filled entries, as JSON, in your report to lead-brand, who adds them. Until then
the legacy entries stay as they are, and `forspring-ui-check waivers` still exits 1.

## Step 4: add the hook

Three files. Run these on a worker box: the hook refuses on `ralph`.

**`.forspring-ui-check.json`** in the repo root (shape: `node_modules/@forspring/ui/schema/forspring-ui-check.schema.json`).
The `<...>` values are yours; the kit does not know them:

```json
{
  "$schema": "node_modules/@forspring/ui/schema/forspring-ui-check.schema.json",
  "start": "<the command that serves the console, using PORT or {port}>",
  "base": "http://127.0.0.1:{port}",
  "ready": "<a path that answers once the server is up>",
  "pages": ["/device", "/oauth", "<the console's other own pages, at most 5 are audited>"],
  "profile": "app"
}
```

- **`profile: "app"`**, not `"site"`. sitespring is a product console. D-164 makes `site` the profile for marketing sites;
  it adds rules that are errors on a product screen's pattern. See Question 2.
- Add `"observeUntil": "YYYY-MM-DD"` (at most 14 days from today) to start in observe mode: report, exit 0. Without it,
  `run` blocks from the first run (D-231).
- Add `"cookieEnv": "<NAME of an environment variable>"` if the pages need a session. The name only, never the value (D-10).
- Add `"product": "<key>"` only if you want the audit's palette checks for your accent. See Question 3.
- No key drops or loosens a rule (D-157). A false alarm is a waiver, not a key.

**`.claude/settings.json`**: exactly what `pnpm exec forspring-ui-before-done settings` prints at v0.110.0. Pasted from this
repo's `dist/check/before-done.js settings` output. Merge the `hooks` and `permissions` keys if the file already has them:

```json
{
  "permissions": {
    "deny": [
      "Edit(**/.forspring-ui-allow.json)",
      "Write(**/.forspring-ui-allow.json)"
    ]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "pnpm exec forspring-ui-before-done note"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "pnpm exec forspring-ui-before-done run",
            "timeout": 120
          }
        ]
      }
    ]
  }
}
```

Check it after the bump: `pnpm exec forspring-ui-before-done settings` prints the same text, byte for byte.

**`.gitignore`**: add one line.

```
.forspring-ui-check.pending
```

The hook's `note` step writes that file after each UI edit. It is a local list; never commit it.

## The expected end

Report these results in the bump PR:

1. `pnpm exec forspring-ui-check waivers` exits 0: no entry has a gap. (This needs lead-brand to have added your filled entries,
   or the entry to be fixed and deleted.)
2. `pnpm exec ui-audit <your usual flags> --format text` on `/device` and `/oauth` has no `stale waiver` line, and its
   headline reads `errors 0, ...`.
3. Every remaining entry in `.forspring-ui-allow.json` is named, with owner, tick and an expiry within 90 days of when it was added.
4. `.forspring-ui-check.json`, `.claude/settings.json` and the `.gitignore` line are in the PR.

Waivers now expire: an entry past its expiry is not applied, its finding counts again and the run can fail
(`expired waiver ... fix the cause or ask lead-brand to renew it`, D-194). Put the dates in your calendar, or plan on
lead-brand's weekly review (`forspring-ui-check waivers --review`).

## Questions for lead-brand

1. **Is 90 days the right longest expiry?** The kit's printed placeholder says "at most 90 days ahead" (D-193, D-194). This
   hand-off repeats it and does not decide it. If it is not 90, change this file before lead-sitespring starts.
2. **Does sitespring also serve marketing pages?** If any page of the sitespring repo is a marketing page (not the console), it
   needs `profile: "site"`, and `.forspring-ui-check.json` has one profile for all its pages. A second config (for example in a
   subfolder, with its own pages) would be needed. This hand-off assumes the console only.
3. **Which `product` key?** `tokens/accent.json` has `sitespring` among others. Whether the console's pages carry that accent is
   for lead-sitespring to say; `--product` with the wrong key gives false palette warnings.
