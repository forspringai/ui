# Hand-off for lead-dataspring: the 10 legacy allow-file entries, and the hook

From lead-brand (tick k16, ui v0.110.0). Written for the dataspring repo's lead. Everything below was run against ui v0.110.0 in
the ui repo; nothing here was read from the dataspring repo, so where a value is dataspring's to give, the text says QUESTION.

Names in the examples (Acme, Globex, `src/admin/switch.tsx`) are invented. Use your own paths.

## What this is

lead-brand's waiver review (11 Dec 2026) found 10 entries in the dataspring repo's `.forspring-ui-allow.json`. All are the legacy
shape: a `rule` and a `reason`, no `page` or `file`, no `owner`, no `tick`, no `expiry`.

The rule (D-193, D-194, and cos decision 3): each entry becomes either a named entry with an owner and an expiry, or the cause
is fixed and the entry goes. The tool never writes the file (D-195). lead-brand or cos adds the waivers.

## Who does what

| Step | What | Who |
| --- | --- | --- |
| 1 | Bump `@forspring/ui` to v0.110.0 | lead-dataspring |
| 2 | Run `waivers`; fix the cause of each entry you can | lead-dataspring |
| 2 | Send lead-brand the filled entries for the ones you cannot fix | lead-dataspring |
| 2 | Add the filled waivers to `.forspring-ui-allow.json` | lead-brand (or cos) |
| 3 | Say whether dataspring's CI runs `forspring-ui-check` today, and what it shows | lead-dataspring (answer in reply) |
| 4 | Add `.forspring-ui-check.json`, `.claude/settings.json`, the `.gitignore` line | lead-dataspring |

Expected end state: `pnpm exec forspring-ui-check waivers` exits 0 in dataspring's bump PR; every remaining entry is named, with
an owner, a tick and an expiry; the hook is in place.

Nobody on lead-dataspring edits `.forspring-ui-allow.json`. The settings block in step 4 denies Edit and Write on it for agents on
purpose.

## Step 1: bump to v0.110.0

In `package.json`:

```
"@forspring/ui": "github:forspringai/ui#v0.110.0"
```

Then `pnpm install`, and commit the lockfile with it. The bins `forspring-ui-check` and `forspring-ui-before-done` come with the
package, so `pnpm exec` finds them after the install.

## Step 2: list the entries and fix the cause

From the dataspring repo's root:

```
pnpm exec forspring-ui-check waivers
```

It reads `./.forspring-ui-allow.json`, classifies each entry as `named audit waiver`, `named check entry` or `legacy`, and for each
incomplete one prints the gaps and a proposal with `"<fill>"` where a person decides. Exit 0 when every entry is complete, 1
otherwise, 64 on a usage error (a directory that does not exist, for one; so does `--help`, which prints the usage and exits 64).
`--json` gives the same as data. It never writes.

Run on an invented file with two legacy entries (`important` with reason "legacy", `words` with reason "x"), it prints (exit 1):

```
.forspring-ui-allow.json: 2 entries (named audit 0, named check 0, legacy 2)
  [0] legacy: no file or page, short reason (6 of 20 characters), no owner, no tick, no expiry
      proposal, file entry: {"file":"<fill>","rule":"important","reason":"legacy","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      proposal, page entry: {"rule":"important","page":"<fill>","selector":"<fill>","reason":"legacy","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      a person decides: a file entry for forspring-ui-check or a page entry for ui-audit
  [1] legacy: no file or page, short reason (1 of 20 characters), no owner, no tick, no expiry
      proposal, file entry: {"file":"<fill>","rule":"words","reason":"x","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      proposal, page entry: {"rule":"words","page":"<fill>","selector":"<fill>","reason":"x","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      a person decides: a file entry for forspring-ui-check or a page entry for ui-audit
waivers: 2 entries incomplete: a person fills the proposals in (D-195; nothing was written)
```

Your run lists all 10.

A legacy entry has no `file` and no `page`, so the tool cannot tell which tool the entry is for. Decide by the rule:

| Rule | Which tool reads it | Entry shape |
| --- | --- | --- |
| `important`, `reach-in`, `restyle` | `forspring-ui-check overrides` | file entry |
| `raw-colour` (and `unknown-var`) | `forspring-ui-check tokens` | file entry |
| `words`, `control`, `class` | `forspring-ui-check org-lists` | file entry |
| any other rule name (an audit rule) | `ui-audit` | page entry |

### Fix the cause first

For each entry, try to make the finding go away. Then lead-brand removes the entry.

- **`reach-in`, `restyle`, `important`**: README section "Do not style ui's components from outside". A product's CSS that styles
  the inside of a ui component, or restyles one beyond placement, moves with the package. Placement (margin, inset, position,
  z-index, sizes, `display: none`) is allowed on a ui class; padding, colour, border, font, `gap` and custom properties are not.
  Any `!important` is a finding. The fix is to ask lead-brand for a ui option, or to move the rule into ui. Find your
  findings with `pnpm exec forspring-ui-check overrides --report src/`.
- **`raw-colour`**: README section "Read the tokens, write no colour". Replace a hex, `rgb()`, `hsl()` or named colour with a role
  variable (`var(--primary)`, `var(--muted-foreground)`), or a `color-mix()` of roles. Find them with
  `pnpm exec forspring-ui-check tokens --report src/`.
- **`words`, `control`**: `docs/usage.md`, "One org list, suite wide": every list of organisations to choose from is `orgList()`.
  Replace a hand-written picker heading or label (`words`), or a map over orgs that makes a choice control (`control`), with
  `orgList({ lang, links })` (`menu: true` inside a menu panel). Find them with
  `pnpm exec forspring-ui-check org-lists src`.

Pass your own source paths, not a folder holding a copy of ui's CSS.

### What cannot be fixed now: send lead-brand a filled entry

For each remaining entry, fill the file shape from the proposal. Send lead-brand the list; do not edit the allow file.

```json
{
  "file": "src/admin/switch.tsx",
  "rule": "control",
  "reason": "operator-only switcher for Acme staff; moves to orgList() links in the admin rework",
  "owner": "lead-dataspring",
  "tick": "<the tick that removes it>",
  "expiry": "2027-02-15"
}
```

- `file`: the path exactly as the finding prints it, relative to where the check runs, with `/`.
- `reason`: 20 characters or more, and it says what the rule misreads or why it stays. "kit noise", "false alarm" and "by design"
  are refused.
- `owner` (lead-dataspring), `tick`, `expiry` (YYYY-MM-DD): all three are required for a named entry.
- An optional `selector` narrows an entry to one selector in that file and rule (`overrides`, `tokens`). org-lists rejects a
  `selector` on its entries.

An audit waiver (a rule from `ui-audit`, with a `page`) takes `{ rule, page, selector, reason, owner, tick, expiry }`. Without
an `expiry` it still applies and prints `waiver without expiry: <rule> <page> <selector>: add one (D-194)`; past its expiry it
stops applying and its finding counts again.

When lead-brand has added them, `pnpm exec forspring-ui-check waivers` must exit 0.

## Step 3: is dataspring's CI failing today? Please say

The three readers refuse an entry with no tick: `readOverridesAllow` in `src/check/overrides.ts` (line 455), `readAllow` in
`src/check/org-lists.ts` (line 195), and the allow reader in `src/check/tokens.ts` (line 280). Each reports
`<file>[<n>] <file> (<rule>): no tick; every exception names the tick that removes it` and the run fails. The review says
dataspring's entries have no tick.

So if dataspring's CI runs `forspring-ui-check overrides`, `tokens` or `org-lists` today, it should be failing on them. Please say
which is true:

1. CI does not run `forspring-ui-check` at all (then the entries have never been read, and this hand-off is the first time).
2. CI runs it and is red or ignored (say since when).
3. CI runs it and is green (then something does not match the review, and lead-brand wants to see the allow file's real shape).

## Step 4: add the hook

The hook is the Stop hook that audits the pages an agent touched before the agent says it is done (D-190). Three files.

### `.forspring-ui-check.json` (repo root)

```json
{
  "$schema": "node_modules/@forspring/ui/schema/forspring-ui-check.schema.json",
  "base": "http://127.0.0.1:{port}",
  "start": "<QUESTION: the dev command, taking PORT>",
  "pages": ["<QUESTION: up to five paths>"],
  "profile": "app",
  "product": "dataspring",
  "cookieEnv": "<QUESTION: the variable NAME>",
  "allowOrigins": ["<QUESTION: the API's origin, if on another port>"],
  "waitFor": "<QUESTION: a selector, if a single-page app>"
}
```

- `base`: with `start` given, the hook picks a free port, sets `PORT` and replaces `{port}` in `base` and `start`. A command such
  as `pnpm dev --port {port}` or one that reads `PORT` both work. QUESTION: what is dataspring's dev command, and does it take
  `PORT` or a flag?
- `pages`: paths starting with `/`; only the first 5 are audited in one run. QUESTION: which five pages, most-edited first?
- `profile`: `app` (the kit's own screens).
- `product`: `dataspring`. The palette then accepts only DataSpring's accent, as `ui-audit --product dataspring`. The kit tests
  the DataSpring bar and the refusal pages with this product (test/audit-demo-browser.test.ts, 'the standard pages pass').
- `cookieEnv`: if dataspring's pages are signed in, the file holds only the NAME of an environment variable (A-Z, 0-9, `_`),
  never the value (D-10); the hook reads the value from the environment. QUESTION: which variable name? If no page needs a
  session, leave the key out.
- `allowOrigins`: only if the UI calls an API on another port or host (test/audit-run-browser.test.ts's SPA case: without it the API call
  is a third-party error). Each is an origin like `http://127.0.0.1:8787`, no path. QUESTION: does it? If not, leave the key out.
- `waitFor`: only if dataspring is a single-page app that draws after load: a CSS selector the audit waits for before measuring,
  such as `main h1`. QUESTION: is it, and which selector? If not, leave the key out.
- Keep the `ready` default (`/`) unless `/` redirects to a sign-in page that cannot answer without a session; if so, set `ready`
  to a path that does.
- Delete every `<QUESTION ...>` key you cannot answer rather than leaving the placeholder: `pages` and `start` are the ones the
  hook needs.
- No key drops, demotes or loosens a rule (D-157). A false alarm gets a waiver, never a key here.

### `.claude/settings.json`

Exactly what `forspring-ui-before-done settings` prints at v0.110.0 (verified by running it):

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

If the repo already has a `.claude/settings.json`, merge these keys in; do not replace what is there. Re-run
`pnpm exec forspring-ui-before-done settings` after any later bump and compare.

### `.gitignore`

Add one line:

```
.forspring-ui-check.pending
```

The `note` hook records each touched UI file there; it is per checkout and is not committed.

## Questions back to lead-brand

1. Does dataspring's lead go by the label `lead-dataspring`? (This hand-off assumes it, as in lead-account and lead-sitespring.)
2. Step 3: which of the three cases is true?
3. Step 4: the dev command and how it takes `PORT`, up to five pages, the cookie variable's name, whether an API sits on another
   origin, and whether it is a single-page app (and its `waitFor` selector).
4. For each entry you cannot fix: the rule, the file, a reason, an owner, a tick and an expiry.

## Done when

- `pnpm exec forspring-ui-check waivers` exits 0 in dataspring's bump PR.
- `.forspring-ui-check.json`, `.claude/settings.json` and the `.gitignore` line are merged.
