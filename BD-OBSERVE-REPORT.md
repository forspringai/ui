# BD-OBSERVE-REPORT (ui-efr, tick bd-observe)

`forspring-ui-before-done run` now audits the chosen pages, prints the report on stderr, keeps the 90 s budget and logs one line per run. Every audit outcome exits 0 (observe mode).

## Done
- `src/check/before-done.ts`:
  - `runPages(urls, config, spawner, now)` takes an injected spawner and clock.
  - It spawns one `process.execPath dist/audit/cli.js <url> --format json` per page, with the file's options (`--profile`, `--cookie-env`, `--allow-origin` repeated, `--wait-for`, `--budget-js`, `--product`, `--marketing`, `--rich-app`, `--allow-status`).
  - A page is killed at 60 s, or sooner when the run's 90 s are nearly spent. No page starts after 90 s. `stop()` on the page source always runs.
  - Exit codes: 0 and 1 are results. 2 passes the `note` on (this covers `invalid_waiver`). 5 prints `pnpm exec playwright install chromium`. 64, other codes or unparseable JSON print `audit could not run ... This is not a pass.`
  - It writes one JSON log line per run (fields as briefed). The path is `<git common dir>/forspring-ui-check.log`, and `UI_CHECK_LOG` overrides it.
  - `.pending` is emptied after a clean run only.
  - `main` runs only when the file is the entry point, so tests can import it.
- `src/check/before-done-report.ts` has the pure `formatReport(results, meta)`:
  - It merges findings by page, rule and selector across widths and themes, and shows `(+N)` for the rest.
  - Output is capped at 20 lines, with errors cut first (`... N more errors`) and at most 5 warnings.
  - It prints waived and stale lines, and the paste-ready entry for the first error only.
  - Every line is redacted with the audit's `redactor` (D-10).
- `tsconfig.audit.json` builds the new file, and `dist/check/*` is rebuilt (dist is committed, D-2).
- Fixtures `test/fixtures/before-done/audit-result-{errors,clean}.json`. The errors fixture is hand-written with 12 distinct errors, 7 warnings, one waived finding, one applied waiver, one stale waiver and a repeat at 380 px.
- `test/before-done-report.test.ts` has 17 tests: exact report output, the 20-line cap, merge, the 200-character cut, cookie redaction, the arguments, the budget with a fake clock and spawner, every exit code, and the log line parsed from a real bin run.
- `docs/usage.md` and `docs/decisions.md` (D-193) are updated.

## Checked
- `tsc --noEmit` is clean and `lint:source` is clean. biome reports only warnings in files I didn't touch, plus formatting I applied.
- `vitest` on `before-done-report`, `before-done-bin` and `help`: 75 pass. I did not run the whole `audit.test.ts`.
- Smoke test with the real Chromium on the fixture site (2 pages):
  - It took about 5.8 s, so one page is far under 60 s.
  - Output was 15 lines, exit 0, and the log outcome was `findings`.
  - `.pending` was kept.
  - I did not run it on the real demo, so there is no per-page time for the PR from there.

## Notes and decisions for lead-brand
- **Exit 2 kept in three cases:** the host refusal, an unreadable `.pending`, and the top-level guard still exit 2. The brief says every outcome exits 0, but the existing bin tests and D-190 pin exit 2 for these. They are not audit outcomes. The refusal is logged as `refused-host` with `blocked: true`. Tell me if observe should make these exit 0 too.
- **Merged counts:** the first line's `E errors, W warnings` count merged unique findings. The parenthesised headline is the audit's own counts, summed when there are several pages. The numbers differ when widths and themes repeat a finding (above: 8 errors against `errors 32`).
- **Page not on error lines:** error lines carry no page, as the spec format has none. The page is only in the paste-ready entry.
- **Config problems:** a bad page list file or a missing page source is logged as `invalid-input` or `no-page`, printed, and exits 0.
- **Not done (bd-block):** `observeUntil`, blocking and the retry counter.
- **Install:** the worktree had no `node_modules`, so I ran `pnpm install --frozen-lockfile --offline`. I also ran `npx biome`, which pulled an unrelated package into the npx cache. It changed nothing in the repo.
