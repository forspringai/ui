# Worker report: forspring/ky5 (waivers expiry D-193, `forspring-ui-check waivers` D-194)

Done, committed locally on ui-ky5, not pushed. The tick is not closed (the lead closes it on merge).

## Checks run on this box
- `pnpm exec vitest run test/check-waivers.test.ts test/audit-policy.test.ts`: 47 passed.
- `pnpm typecheck`, `pnpm knip`, `pnpm lint:source`: exit 0.
- `node dist/check/cli.js waivers test/fixtures/waivers`: one proposal per legacy entry (the no-file/no-page entry gets two shapes), exit 1.
- `node dist/check/cli.js waivers --review test/fixtures/waivers`: prints the markdown review.
- NOT run: `pnpm build` (its first step renders PNGs in Chromium, and this box lacks libnspr4). I ran `tsc -p tsconfig.audit.json` (the build's audit step) so dist/audit and dist/check are rebuilt. test/audit.test.ts (browser) was not run.

## For the PR body: question for the lead (blocking nothing)
1. Every forspring-ui-check reader refuses an entry with no tick (overrides.ts line 453), yet the review says 40 legacy entries on important, reach-in, restyle, raw-colour, words, control have "rule + reason, no page/owner/tick". Either those entries have a tick or those repos' checks fail today. The fixture has both (entries with a tick and without). Which is it?
2. Where does the weekly review run, and who schedules it? ralph holds the product repos. A node script reading JSON is not a test, build or browser, but cos 4300 sends heavy work to a box.

## Choices to check
- Fixture layout: the brief names legacy/ and named/ subdirs, but the acceptance command is `waivers test/fixtures/waivers` and must print the legacy proposals. So the legacy fixture is `test/fixtures/waivers/.forspring-ui-allow.json` (the parent dir) and the named one is `test/fixtures/waivers/named/.forspring-ui-allow.json`. The FILES list's legacy.json/named.json names were not used.
- The "added in the last 7 days" section compares each commit's version of the file with its parent's (`git log --since=7.days` to list commits, `git show`), not `git log -p`, because pretty-printed JSON entries span lines and a diff would not give whole entries.
- `incomplete` in --review counts every entry with a gap. Named entries are complete by definition, so it equals the legacy count today.
- Added `ORG_LIST_RULES` to org-lists.ts (the rule list the new check needs) and exported `REASON_MIN`, `REFUSED_PHRASES`, `isDate` from policy.ts.
- No deletions were needed.
