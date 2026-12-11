# Blocked: no node_modules in the worktree

`pnpm --dir /home/dev/workspace/ui-bkh exec vitest run test/audit.test.ts -t "head-unique (D-204)"` fails:
`ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL Command "vitest" not found`. /home/dev/workspace/ui-bkh/node_modules does not exist.

The code, fixtures, tests and docs are written and committed, but NOT run: no vitest, typecheck or knip.

Recommendation: run `pnpm install` in the worktree (I did not, since the brief does not allow it), then run the acceptance commands: head-unique, crawl, `pnpm typecheck`, `pnpm knip`.
