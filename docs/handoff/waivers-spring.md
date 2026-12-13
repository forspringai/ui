# Hand-off for lead-spring: the 7 legacy allow-file entries, and the hook

From lead-brand (tick cxn, ui v0.110.0). Written for the spring repo's lead. Every command and message below was run in the ui
repo at v0.110.0; nothing here was read from the spring repo, so where a value is spring's to give, the text says QUESTION.

Names in the examples (Acme, Globex, `src/admin/switch.tsx`) are invented. Use your own paths.

Structure copied from `docs/handoff/waivers-account.md` (tick 9x6, written first of the two hand-offs that exist; neither is on
`main` yet when this was written).

## What this is

lead-brand's waiver review (11 Dec 2026) found 7 entries in the spring repo's `.forspring-ui-allow.json`. All are the legacy
shape: a `rule` and a `reason`, no `page` or `file`, no `owner`, no `tick`, no `expiry`.

The rule (D-193, D-194, and cos decision 3): each entry becomes either a named entry with an owner and an expiry, or the cause
is fixed and the entry goes. The tool never writes the file (D-195). lead-brand or cos adds the waivers.

## Who does what

| Step | What | Who |
| --- | --- | --- |
| 1 | Bump `@forspring/ui` to v0.110.0 | lead-spring |
| 2 | Run `waivers` (over each directory that holds an allow file); fix the cause of each entry you can | lead-spring |
| 2 | Send lead-brand the filled entries for the ones you cannot fix | lead-spring |
| 3 | Say whether spring's CI runs `forspring-ui-check` today, and what it shows | lead-spring (answer in reply) |
| 4 | Add `.forspring-ui-check.json`, `.claude/settings.json`, the `.gitignore` line | lead-spring |
| 2 | Add the filled waivers to `.forspring-ui-allow.json` | lead-brand (or cos) |

Nobody on lead-spring edits `.forspring-ui-allow.json`. The settings block in step 4 denies Edit and Write on it for agents on
purpose.

## Step 1: bump to v0.110.0

In `package.json`:

```
"@forspring/ui": "github:forspringai/ui#v0.110.0"
```

Then `pnpm install`, and commit the lockfile with it. The bins `forspring-ui-check` and `forspring-ui-before-done` come with the
package, so `pnpm exec` finds them after the install.

## Step 2: list the entries and fix the cause

From the spring repo's root:

```
pnpm exec forspring-ui-check waivers
```

It reads `./.forspring-ui-allow.json`, classifies each entry as `named audit waiver`, `named check entry` or `legacy`, and for each
incomplete one prints the gaps and a proposal with `"<fill>"` where a person decides. Exit 0 when every entry is complete, 1
otherwise, 64 on a usage error (a directory that does not exist, or any unknown option: there is no `--help`, a bare
`waivers --help` exits 64 and prints the usage). `--json` gives the same as data. It never writes.

Run on an invented file with two legacy entries, it prints (exit 1; the real first line starts with the file's path as given):

```
.forspring-ui-allow.json: 2 entries (named audit 0, named check 0, legacy 2)
  [0] legacy: no file or page, short reason (6 of 20 characters), no owner, no tick, no expiry
      proposal, file entry: {"file":"<fill>","rule":"important","reason":"legacy","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      proposal, page entry: {"rule":"important","page":"<fill>","selector":"<fill>","reason":"legacy","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      a person decides: a file entry for forspring-ui-check or a page entry for ui-audit
  [1] legacy: no file or page, no owner, no tick, no expiry
      proposal, file entry: {"file":"<fill>","rule":"words","reason":"the picker heading is a product name","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      proposal, page entry: {"rule":"words","page":"<fill>","selector":"<fill>","reason":"the picker heading is a product name","owner":"<fill>","tick":"<fill>","expiry":"<fill>"}
      a person decides: a file entry for forspring-ui-check or a page entry for ui-audit
waivers: 2 entries incomplete: a person fills the proposals in (D-195; nothing was written)
```

Your run lists all 7.

### More than one allow file (QUESTION 1)

`waivers` takes any number of directories: `pnpm exec forspring-ui-check waivers . api`. It reads `<dir>/.forspring-ui-allow.json`
for each; a directory with no such file prints `<dir>/.forspring-ui-allow.json: no file` and is not an error; one that is not
a directory exits 64. The exit code covers all of them together (1 if any entry in any directory is incomplete).

If spring is one app with one allow file at the repo root, run it as above. If spring is a monorepo with an allow file in more
than one package, say which directories (QUESTION 1) so lead-brand can put them in the "done when" check below. The review found
7 entries in all; say how they split.

### Which tool reads a legacy entry

A legacy entry has no `file` and no `page`, so the tool cannot tell which tool the entry is for. Decide by the rule:

| Rule | Which tool reads it | Entry shape |
| --- | --- | --- |
| `important`, `reach-in`, `restyle` | `forspring-ui-check overrides` | file entry |
| `raw-colour` (and `unknown-var`) | `forspring-ui-check tokens` | file entry |
| `words`, `control`, `class` | `forspring-ui-check org-lists` | file entry |
| any other rule name (an audit rule) | `ui-audit` | page entry |

### Fix the cause first

For each entry, try to make the finding go away. Then lead-brand removes the entry.

- **`reach-in`, `restyle`, `important`**: README section "Do not style ui's components from outside". Placement (margin,
  inset, position, z-index, sizes, `display: none`) is allowed on a ui class; padding, colour, border, font, `gap` and custom
  properties are not. Any `!important` is a finding. The fix is to ask lead-brand for a ui option, or to move the rule into ui.
  Find your findings with `pnpm exec forspring-ui-check overrides --report src/`.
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
  "owner": "lead-spring",
  "tick": "<the tick that removes it>",
  "expiry": "2027-02-15"
}
```

- `file`: the path exactly as the finding prints it, relative to where the check runs, with `/`.
- `reason`: 20 characters or more, and it says what the rule misreads or why it stays. "kit noise", "false alarm" and "by design"
  are refused.
- `owner` (`lead-spring`, see QUESTION 2), `tick`, `expiry` (YYYY-MM-DD, at most 90 days ahead, as the kit's printed placeholder
  says): all three are required for a named entry.
- An optional `selector` narrows an entry to one selector in that file and rule (`overrides`, `tokens`). org-lists rejects a
  `selector` on its entries.

An audit waiver (a rule from `ui-audit`, with a `page`) takes `{ rule, page, selector, reason, owner, tick, expiry }`. Without
an `expiry` it still applies and prints `waiver without expiry: <rule> <page> <selector>: add one (D-194)`; past its expiry it
stops applying and its finding counts again.

When lead-brand has added them, `pnpm exec forspring-ui-check waivers` (over each directory from QUESTION 1) must exit 0.

## Step 3: is spring's CI failing today? Please say

The three readers refuse an entry with no tick: `readOverridesAllow` in `src/check/overrides.ts`, `readAllow` in
`src/check/org-lists.ts`, and the allow reader in `src/check/tokens.ts`. Each reports
`<file>[<n>] <file> (<rule>): no tick; every exception names the tick that removes it` and the run fails. The review says
spring's entries have no tick.

So if spring's CI runs `forspring-ui-check overrides`, `tokens` or `org-lists` today, it should be failing. Please say which is
true (QUESTION 3):

1. CI does not run `forspring-ui-check` at all (then the entries have never been read, and this hand-off is the first time).
2. CI runs it and is red or ignored (say since when).
3. CI runs it and is green (then something does not match the review, and lead-brand wants to see the allow file's real shape).

## Step 4: add the hook

The hook is the Stop hook that audits the pages an agent touched before the agent says it is done (D-190). Three files. It
refuses on a host named `ralph` (`UI_CHECK_REFUSE_HOSTS`): it needs a browser, so agents run it on a worker box.

### `.forspring-ui-check.json` (repo root)

```json
{
  "$schema": "node_modules/@forspring/ui/schema/forspring-ui-check.schema.json",
  "base": "http://127.0.0.1:{port}",
  "start": "<QUESTION 4: the dev command, taking PORT>",
  "pages": ["<QUESTION 5: up to five paths>"],
  "profile": "app",
  "product": "spring",
  "cookieEnv": "<QUESTION 6: the variable NAME>",
  "richApp": true
}
```

The key set is fixed (the schema refuses any other key). Notes per key:

- `base`: with `start` given, the hook picks a free port, sets `PORT` and replaces `{port}` in `base` and `start`. A command such
  as `pnpm dev --port {port}` or one that reads `PORT` both work. QUESTION 4: what is spring's dev command, and does it take
  `PORT` or a flag?
- `pages`: paths starting with `/`; only the first 5 are audited in one run. QUESTION 5: which five pages, most-edited first?
- `profile`: `app` (the kit's own screens). `site` is for SiteSpring marketing sites, so spring uses `app`. If spring also
  serves marketing pages, say so: the file has one profile for all its pages.
- `product`: `"spring"`. I checked `tokens/accent.json` at v0.110.0: `spring` is a product key there (BrainSpring is part of it;
  its accent is Forspring's blue, hub D-101), and `spring` is a member of `Product` in `src/html.ts`. The audit's palette
  checks then use that accent.
- `cookieEnv`: if spring's pages are signed in, this holds only the NAME of an environment variable (A-Z, 0-9, `_`), never the
  value (D-10); the hook reads the value from the environment. QUESTION 6: is any audited page signed in, and which variable
  name? If no page needs a session, leave the key out.
- `richApp`: `true` only if spring is a React app on shadcn (the schema: "A React app on shadcn", the hook passes
  `ui-audit --rich-app`, D-33). Why: with it, the audit checks each shadcn `data-slot` element's radius, min-height and
  font-size against the family's table (README "Tailwind v4 and shadcn"). I cannot tell from here whether spring is such an
  app, so QUESTION 7: is spring a React app on shadcn, with `shadcn.css` imported and its components copied in? If yes, keep
  `"richApp": true`; if not, delete the line. Do not set it for a server-rendered or plain-CSS app.
- Keep the `ready` default (`/`) unless `/` redirects to a sign-in page that cannot answer without a session; if so, set `ready`
  to a path that does.
- Add `"observeUntil": "YYYY-MM-DD"` (at most 14 days from today) to start in observe mode: findings are reported, not blocking.
- No key drops, demotes or loosens a rule (D-157). A false alarm gets a waiver, never a key here.

### `.claude/settings.json`

Exactly what `forspring-ui-before-done settings` prints at v0.110.0 (verified by running `node dist/check/before-done.js settings`
in the ui repo; exit 0):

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

1. Which directories hold a `.forspring-ui-allow.json` (the repo root only, or also package directories in a monorepo), and how
   do the 7 entries split across them?
2. Does spring's lead go by the label `lead-spring`? (This hand-off assumes it.)
3. Step 3: which of the three cases is true?
4. Step 4: spring's dev command, and whether it reads `PORT` or takes a flag.
5. Up to five pages to audit, most-edited first.
6. Is any audited page signed in, and the cookie variable's NAME?
7. Is spring a React app on shadcn (`richApp: true`), or not?
8. For each entry you cannot fix: the rule, the file, a reason, an owner, a tick and an expiry.

## Done when

- `pnpm exec forspring-ui-check waivers` exits 0 in the spring repo's bump PR (over each directory from question 1); every
  remaining entry is named, with an owner, a tick and an expiry.
- `.forspring-ui-check.json`, `.claude/settings.json` and the `.gitignore` line are merged.
