#!/usr/bin/env bash
# Runs ON THE BOX (worker-trial-2): install, build and the whole browser audit test file for the lane B branch (ui-r5b). Output: /tmp/r5b-audit.txt (and .done when finished).
W=/home/dev/workspace/ui-r5b
rm -f /tmp/r5b-audit.txt /tmp/r5b-audit.done
{
  echo "== install"; pnpm --dir $W install --frozen-lockfile 2>&1 | tail -2
  echo "== build"; pnpm --dir $W build 2>&1 | tail -2 | cut -c1-120
  echo "== audit tests"; pnpm --dir $W exec vitest run test/audit.test.ts --reporter=default > /tmp/r5b-audit-full.txt 2>&1; grep -E 'FAIL|Test Files|Tests ' /tmp/r5b-audit-full.txt | sed 's/\x1b\[[0-9;]*m//g' | sort | uniq | cut -c1-240
} > /tmp/r5b-audit.txt 2>&1
touch /tmp/r5b-audit.done
