# Hand-off: forspring.ai's own site, the before-done hook with `--profile site`

For: the lead of the repo that holds forspring.ai's site (area label `lead-<repo>`; the change is theirs, lead-brand reviews any waivers).
From: lead-brand (tick 7bz).
Kit version: `v0.110.0`.

This is steps and exact contents, not a diff: the site repo is not on the box, so nothing here was run against it. The
settings output in section 3 was produced in the ui repo at v0.110.0. Names in examples (Acme, Globex) are invented.

## Open questions (answer these first)

1. **Which repo holds forspring.ai's site, and who leads it?** Not answered from the ui repo. The ui repo only says: "forspring.ai
   runs on SiteSpring" (`brand/voice.md`), and calls it "the retired forspring.ai site (its `site/DESIGN.md`)"
   (`brand/README.md`). So it may be the sitespring repo, or the `forspring` repo that lead-brand's waiver review lists with no
   allow file. Not assumed. lead-brand to confirm the repo and its lead before this goes out.
2. **`start`:** the site's dev or preview command, taking the port from `PORT` (or `{port}`). Its lead fills it in.
3. **`pages`:** the four most-visited pages besides `/`. Its lead fills them in (analytics).

## Answers from lead-brand (13 Dec 2026)

1. **Where the site lives.** forspring.ai is a SiteSpring workspace site (site slug `forspring`, org `forspring`): an Astro project that is edited only through the `sitespring` CLI or MCP with the site's own key, never a git checkout on a developer machine. lead-brand drafts, previews and deploys it (cos 4810). So there is no local repo for a Claude Code Stop hook to run in; the before-done hook below applies only if the site is ever worked on as a local checkout. Until then, the same kit check runs against the draft's PREVIEW address from any box with the built kit:
   `node dist/audit/cli.js https://forspring--preview.sites.sitespring.app/ --profile site --marketing`
   Do it before every deploy that changes a page, and list findings in the deploy note.
2. **`start`.** Not needed for the preview-address run above. For a local checkout, the Astro preview command with the port from `{port}`.
3. **`pages`.** `/`, `/da`, `/spring`, `/da/spring`, `/da/priser` (the front pages and the product and price pages; adjust from analytics once the hook is wired).

## 1. `package.json`

```
"@forspring/ui": "github:forspringai/ui#v0.110.0"
```

Bump first, then install with your lockfile as usual. v0.110.0 carries the D-155..D-166 rules and the site profile.

## 2. `.forspring-ui-check.json` (repo root)

```json
{
  "base": "http://127.0.0.1:{port}",
  "start": "<QUESTION: the site's dev or preview command, reading PORT, e.g. pnpm preview --port {port}>",
  "ready": "/",
  "pages": ["/", "<QUESTION: page 2>", "<QUESTION: page 3>", "<QUESTION: page 4>", "<QUESTION: page 5>"],
  "profile": "site",
  "marketing": true
}
```

(The `<QUESTION ...>` placeholders are not final values: replace them before committing.)

- `base`: where the hook looks for the site. `{port}` is replaced with a free port the hook picks, so several worktrees on one box do not clash.
- `start`: the command the hook runs to start the site on that port (`PORT` is also set in its environment). It is the hook's own server, stopped afterwards.
- `ready`: the path the hook waits on before it audits.
- `pages`: the pages audited; at most the first 5 are read, the rest are skipped.
- `profile`: `site` adds the marketing-site rules (`page-head`, `one-cta`, `suite-row`, ...). It is for marketing sites on SiteSpring only, never a product screen (D-164).
- `marketing`: `true` is the `--marketing` flag (marketing motion, type and language rules).
- There is **no `observeUntil`** on purpose: with no key the hook **blocks from day one** (exit 2 on an unwaived error, an audit that could not run, or no page). Do not add one.

If the site is built to `dist/` and has no dev server, drop `start`: with no `start` and nothing answering on `base`, the hook serves `dist/` itself (build first, or it audits old output; the hook notes when `dist/` is older than your change).

## 3. `.claude/settings.json`

The exact output of `node dist/check/before-done.js settings` in the ui repo at v0.110.0:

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

If the repo already has a `.claude/settings.json`, merge, do not replace:

- `permissions.deny`: add the two `Edit(...)`/`Write(...)` entries to the existing array (no duplicates); keep every other entry and other `permissions` keys.
- `hooks.PostToolUse` and `hooks.Stop`: append the entries above to the existing arrays (create the array if absent); keep existing hooks.
- Every other top-level key stays as it is.

The deny entries mean an agent cannot edit `.forspring-ui-allow.json`: waivers are never made by an agent (D-192).

## 4. `.gitignore`

```
.forspring-ui-check.pending
```

## Steps for the lead

1. Bump `@forspring/ui` to `v0.110.0` (section 1) and install.
2. On a box (not ralph; it needs Chromium), run once for each page in `pages`:
   `pnpm exec ui-audit <page> --profile site --marketing --format text`
3. Fix the errors. `icon-tile-stack` and `kicker-above-heading` are always errors under the site profile (D-164): fix them, they cannot be waived away by config.
4. For a real false alarm, do not waive it yourself with an agent: propose a named waiver to lead-brand with rule, page, selector, a reason of at least 20 characters (not "kit noise", "false alarm" or "by design"), owner, tick and expiry (D-157, D-193). lead-brand reviews it.
5. Commit `.forspring-ui-check.json`, `.claude/settings.json` and the `.gitignore` line (with the `package.json` bump).

**The hook refuses on ralph** (`before-done: not on ralph; run this agent on a worker box`). Run the agents that work on this repo on a box.

Scope (cos, Q5): forspring.ai's own site is the second repo, after ui. Other SiteSpring sites follow only with their next real change.
