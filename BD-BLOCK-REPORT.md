# BD-BLOCK-REPORT (ui-qe8, tick bd-block)

`forspring-ui-before-done run` now blocks when the mode says so, keeps per-session retry counts, and has browser tests end to end. Decision D-194.

## Done
- `src/check/before-done.ts`:
  - Mode: `observeUntil` on or after today's local date is observe. Later, or no key, or an unreadable page list file, is block.
  - Block mode exits 2 for an unwaived error, `could-not-run`, `no-page`, `invalid-input` (this covers ui-audit exit 2, a refused waiver and a bad config key) and a refused host.
  - Warnings and review findings exit 0.
  - An over-budget skip exits 0 only when no unwaived error was found on the pages reached. Otherwise it exits 2.
  - Observe mode prints the same report and exits 0. It ends with `before-done: observe mode until <date>; from <date+1> this blocks`. The log says mode `observe`, blocked false.
  - Retry state is `<git common dir>/forspring-ui-check.state`, keyed by `session_id`.
    - `stop_hook_active` false deletes the session's entry first.
    - A block adds 1 to `blocks`. From the second block it prints `second block: fix or waive, do not retry unchanged`.
    - The third `could-not-run` block prints `ask a person` (and still exits 2).
    - A clean run deletes the entry.
    - `retry` in the log is `blocks` before the run.
  - ui-audit is now spawned with the repo root as its cwd. Before, it read `.forspring-ui-allow.json` from wherever the hook ran, so waivers were missed outside the root.
- `test/before-done-browser.test.ts`: 8 Chromium tests, about 29 s in total.
  - Observe, block, observeUntil yesterday, a second block (and a reset when `stop_hook_active` is false), green, a correct waiver, the `false alarm` waiver, and `allowSpacing`.
  - The red page's card is a box-shadow card (rule `card-flat`). The repo's static dist server has dist/ as its root, so the fixtures link `/tokens.css`, `/fonts.css` and `/components.css`. The test copies the kit's built CSS and `fonts/` into the temp dist/.
- Fixtures `test/fixtures/before-done/red/index.html` and `green/index.html`.
- `test/before-done-report.test.ts`: the old "exits 0 (observe)" bin test now expects exit 2, mode block, blocked true. A bare repo with no `observeUntil` blocks.
- `docs/usage.md` and `docs/decisions.md` (D-194). `dist/check/before-done.js` and `.d.ts` rebuilt with `pnpm build`, which worked on this box.

## Checked
- `pnpm exec vitest run test/before-done-browser.test.ts`: 8 pass. Also green: before-done-bin, before-done-report, before-done-config, build and usage tests. I did not run `test/audit.test.ts`.
- `pnpm typecheck` and `pnpm lint:source`: clean.

## Notes and decisions for lead-brand
- **`pnpm knip` fails**, and not from this tick. It lists three unused exports in `src/check/before-done-report.ts`: `LINE_CAP`, `TEXT_CAP` and `pagePath`. That file is outside this tick's FILES list. The fix is to de-export the two constants and delete `pagePath`.
- **Exit 2 in observe mode** is kept for the host refusal, an unreadable pending file and the top-level guard (D-193). Say so if observe should exit 0 for these too.
- **`couldNotRun`** counts `could-not-run` and `no-page` blocks. It does not count `invalid-input` or a refused host.
- **Config unreadable:** no `observeUntil` can be known, so the run blocks. This includes an `observeUntil` more than 14 days ahead.
- **Line cap:** the retry and observe lines are added after the report's 20-line cap, so a block with the maximum report can print up to 22 lines.
- **Fixture:** the brand link has no `aria-label`. `Acme CRM` against the visible `AcmeSupport` made axe's `label-content-name-mismatch` an error, so the green page was not clean.
