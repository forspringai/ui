# Hand-off for lead-canonify: the 6 legacy allow-file entries, and the hook

From lead-brand (tick 2xy, ui v0.110.0). Written for the canonify repo's lead. Everything below was run against ui v0.110.0;
nothing here was read from the canonify repo, so where a value is canonify's to give, the text says QUESTION.

Names in the examples (Acme, Globex, `src/themes/acme.ts`) are invented. Use your own paths.

## What this is

lead-brand's waiver review (11 Dec 2026) found 6 entries in the canonify repo's `.forspring-ui-allow.json`. All are the legacy
shape: a `rule` and a `reason`, no `page` or `file`, no `owner`, no `tick`, no `expiry`.

The rule (D-193, D-194, and cos decision 3): each entry becomes either a named entry with an owner and an expiry, or the cause
is fixed and the entry goes. The tool never writes the file (D-195). lead-brand or cos adds the waivers.

## Read this before you fill anything: geometry is not waivable

ui's geometry is fixed: radii, the 4px space scale, control heights, the type ladders (AGENTS.md, "Geometry is fixed").
Products choose values, never geometry, and customer themes are canonify's seam: a customer picks colours and the like through
a theme (`@forspring/ui/theme`, `validateTheme()` and `customerTheme()`; schema `schema/customer-theme.schema.json`), and
nothing more.

So if an entry covers a restyle of geometry (a radius, a padding, a gap, a control height, a font size on a ui component, a
`!important` that forces one), the fix is **not a waiver**:

- if a customer is meant to choose it, it is a **theme value**: ask lead-brand whether the theme file can carry it;
- if the product needs a different shape for a real case, it is a **kit option**: ask lead-brand for an option on the ui
  helper (a new size is a token in ui first);
- otherwise the rule in canonify's CSS goes.

A waiver for geometry will not be added. Entries that are about something else (a raw colour in a customer-preview swatch, say)
may be named, as below.

## Who does what

| Step | What | Who |
| --- | --- | --- |
| 1 | Bump `@forspring/ui` to v0.110.0 | lead-canonify |
| 2 | Run `waivers`; fix the cause of each entry you can (theme value, kit option, or remove the rule) | lead-canonify |
| 2 | Send lead-brand the filled entries for the ones you cannot fix | lead-canonify |
| 3 | Say whether canonify's CI runs `forspring-ui-check` today, and what it shows | lead-canonify (answer in reply) |
| 4 | Add `.forspring-ui-check.json`, `.claude/settings.json`, the `.gitignore` line | lead-canonify |
| 2 | Add the filled waivers to `.forspring-ui-allow.json` | lead-brand (or cos) |

Expected end state: `pnpm exec forspring-ui-check waivers` exits 0 in the canonify repo's bump PR; every remaining entry is
named, with an owner, a tick and an expiry; the hook is in place.

Nobody on lead-canonify edits `.forspring-ui-allow.json`. The settings block in step 4 denies Edit and Write on it for agents
on purpose.

## Step 1: bump to v0.110.0

In `package.json`:

```
"@forspring/ui": "github:forspringai/ui#v0.110.0"
```

Then `pnpm install`, and commit the lockfile with it. The bins `forspring-ui-check` and `forspring-ui-before-done` come with the
package, so `pnpm exec` finds them after the install.

## Step 2: list the entries and fix the cause

From the canonify repo's root:

```
pnpm exec forspring-ui-check waivers
```

It reads `./.forspring-ui-allow.json`, classifies each entry as `named audit waiver`, `named check entry` or `legacy`, and for each
incomplete one prints the gaps and a proposal with `"<fill>"` where a person decides. Exit 0 when every entry is complete, 1
otherwise, 64 on a usage error. `--json` gives the same as data. It never writes.

Run on an invented file with two legacy entries, it prints (exit 1):

```
.forspring-ui-allow.json: 2 entries (named audit 0, named check 0, legacy 2)
  [0] legacy: no file or page, short reason (6 of 20 characters), no owner, no tick, no expiry
      proposal, file entry: {"file":"<fill>","rule":"important","reason":"legacy","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      proposal, page entry: {"rule":"important","page":"<fill>","selector":"<fill>","reason":"legacy","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      a person decides: a file entry for forspring-ui-check or a page entry for ui-audit
  [1] legacy: ...
waivers: 2 entries incomplete: a person fills the proposals in (D-195; nothing was written)
```

(The real line starts with the file's path as given.) Your run lists all 6.

A legacy entry has no `file` and no `page`, so the tool cannot tell which tool the entry is for. Decide by the rule:

| Rule | Which tool reads it | Entry shape |
| --- | --- | --- |
| `important`, `reach-in`, `restyle` | `forspring-ui-check overrides` | file entry |
| `raw-colour` (and `unknown-var`) | `forspring-ui-check tokens` | file entry |
| `words`, `control`, `class` | `forspring-ui-check org-lists` | file entry |
| any other rule name (an audit rule) | `ui-audit` | page entry |

### Fix the cause first

For each entry, try to make the finding go away. Then lead-brand removes the entry.

- **`reach-in`, `restyle`, `important`**: README section "Do not style ui's components from outside". CSS that styles the inside
  of a ui component, or restyles one beyond placement, moves with the package. Placement (margin, inset, position, z-index,
  sizes, `display: none`) is allowed on a ui class; padding, colour, border, font, `gap` and custom properties are not. Any
  `!important` is a finding. For canonify these are the likeliest geometry cases: see "geometry is not waivable" above. Find
  your findings with `pnpm exec forspring-ui-check overrides --report src/`.
- **`raw-colour`**: README section "Read the tokens, write no colour". Replace a hex, `rgb()`, `hsl()` or named colour with a
  role variable (`var(--primary)`, `var(--muted-foreground)`), or a `color-mix()` of roles. A customer's own colour belongs in
  the customer theme, not in canonify's CSS. Find them with `pnpm exec forspring-ui-check tokens --report src/`.
- **`words`, `control`**: `docs/usage.md`, "One org list, suite wide": every list of organisations to choose from is `orgList()`.
  Replace a hand-written picker heading or label (`words`), or a map over orgs that makes a choice control (`control`), with
  `orgList({ lang, links })` (`menu: true` inside a menu panel). Find them with
  `pnpm exec forspring-ui-check org-lists src`.

Pass your own source paths, not a folder holding a copy of ui's CSS.

### What cannot be fixed now: send lead-brand a filled entry

For each remaining entry that is not geometry, fill the file shape from the proposal. Send lead-brand the list; do not edit the
allow file.

```json
{
  "file": "src/preview/swatch.tsx",
  "rule": "raw-colour",
  "reason": "shows a customer's own colour (Acme) in the theme preview; the value comes from the theme file",
  "owner": "lead-canonify",
  "tick": "<the tick that removes it>",
  "expiry": "2027-02-15"
}
```

- `file`: the path exactly as the finding prints it, relative to where the check runs, with `/`.
- `reason`: 20 characters or more, and it says what the rule misreads or why it stays. "kit noise", "false alarm" and "by design"
  are refused.
- `owner`, `tick`, `expiry` (YYYY-MM-DD): all three are required for a named entry.
- An optional `selector` narrows an entry to one selector in that file and rule (`overrides`, `tokens`). org-lists rejects a
  `selector` on its entries.

An audit waiver (a rule from `ui-audit`, with a `page`) takes `{ rule, page, selector, reason, owner, tick, expiry }`. Without
an `expiry` it still applies and prints `waiver without expiry: <rule> <page> <selector>: add one (D-194)`; past its expiry it
stops applying and its finding counts again.

When lead-brand has added them, `pnpm exec forspring-ui-check waivers` must exit 0.

## Step 3: is canonify's CI failing today? Please say

The three readers refuse an entry with no tick: `readOverridesAllow` in `src/check/overrides.ts`, `readAllow` in
`src/check/org-lists.ts`, and the allow reader in `src/check/tokens.ts`. Each reports
`<file>[<n>] <file> (<rule>): no tick; every exception names the tick that removes it` and the run fails. The review says
canonify's entries have no tick.

So if canonify's CI runs `forspring-ui-check overrides`, `tokens` or `org-lists` today, it should be failing. Please say which
is true:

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
  "cookieEnv": "<QUESTION: the variable NAME>"
}
```

- `base`: with `start` given, the hook picks a free port, sets `PORT` and replaces `{port}` in `base` and `start`. A command such
  as `pnpm dev --port {port}` or one that reads `PORT` both work. QUESTION: what is canonify's dev command, and does it take
  `PORT` or a flag?
- `pages`: paths starting with `/`; only the first 5 are audited in one run. QUESTION: which five pages, most-edited first?
- `profile`: `app` (the kit's own screens). `site` is for marketing sites.
- No `product` key: canonify is not a product key in `tokens/accent.json` (checked at v0.110.0; the keys are forspring, spring,
  sitespring, dataspring, appspring, flowspring, pulsespring and so on), so it takes the Forspring default. If canonify's own
  pages should carry an accent, that is a decision for lead-brand and the hub, not a key to invent here.
- `cookieEnv`: if canonify's pages are signed in, the file holds only the NAME of an environment variable (A-Z, 0-9, `_`), never
  the value (D-10); the hook reads the value from the environment. QUESTION: which variable name? If no page needs a session,
  leave the key out.
- Keep the `ready` default (`/`) unless `/` redirects to a sign-in page that cannot answer without a session; if so, set `ready`
  to a path that does.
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

1. Does the canonify repo's lead go by the label `lead-canonify`? (This hand-off assumes it.)
2. Step 2: for each entry you cannot fix: the rule, the file, a reason, an owner, a tick and an expiry. For each one that covers
   geometry: the theme value or kit option you need.
3. Step 3: which of the three cases is true?
4. Step 4: the dev command and how it takes `PORT`, up to five pages, and the cookie variable's name.

## Done when

- `pnpm exec forspring-ui-check waivers` exits 0 in the canonify repo's bump PR.
- `.forspring-ui-check.json`, `.claude/settings.json` and the `.gitignore` line are merged.
