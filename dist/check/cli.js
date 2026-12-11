#!/usr/bin/env node
// forspring-ui-check: static checks a product runs in its CI, with no browser. Two checks:
//
//   forspring-ui-check org-lists [--allow <file>] [--json] <path>...                (D-59)
//   forspring-ui-check overrides [--allow <file>] [--json] [--report] <path>...     (D-85)
//   forspring-ui-check tokens [--allow <file>] [--json] [--report] <path>...        (D-96)
//   forspring-ui-check waivers [--json] [--review] [<dir>...]                       (D-194)
//
// Exit 0 when nothing is found (or every finding is allowlisted), 1 on a finding or a bad allowlist, 64 on a usage
// error.
import { USAGE as MCP_USAGE, mcpDiscoveryMain } from './mcp-discovery.js';
import { checkOrgLists } from './org-lists.js';
import { checkOverrides, OVERRIDE_RULES } from './overrides.js';
import { pathProblem } from './paths.js';
import { checkTokens, TOKEN_RULES } from './tokens.js';
import { WAIVERS_USAGE, waiversMain } from './waivers.js';
export const USAGE = `forspring-ui-check <check> [options] <path>...

Checks: org-lists, overrides, tokens, waivers.

forspring-ui-check org-lists [--allow <file>] [--json] <path>...

Finds a list of organisations a product draws by hand instead of @forspring/ui's orgList() (orgPicker,
chooseOrgPage, the bar's org switcher). Paths are files or directories, relative to the current directory.
--allow  the allowlist (default .forspring-ui-allow.json): [{ "file", "rule", "reason", "tick" }].
         "file" is the path as the finding prints it (relative to where the check runs, with /);
         "rule" is a rule NAME: words, control or class (not a line number or the matched text);
         an entry without a tick fails the run, and an unused one is reported. Example:
         [{ "file": "src/admin/switch.tsx", "rule": "control",
            "reason": "operator-only switcher, moves to orgList() links", "tick": "abc" }]
--json   the result as JSON on stdout.

Rules: words (a picker's heading or label written by hand), control (a map over orgs that makes a
choice control, in markup or built in client script, a control carrying an org field, a select of
orgs), class (the package's org-list classes or data-forspring-org-list written by hand).

forspring-ui-check overrides [--allow <file>] [--json] [--report] <path>...

Finds a product's CSS that reaches into or restyles a @forspring/ui component. Paths are .css files or directories
(walked; node_modules and dist are skipped). The package's classes are read from its own components.css.
--allow   as for org-lists (the same file; each check ignores the other's rule names). An entry may add
          "selector": the selector text as a finding prints it (whitespace collapsed): it then covers that
          selector only, not the whole file and rule; one that matches nothing is reported as unused
--json    the result as JSON on stdout
--report  the counts per rule and per file, and how many each allowlist covers; exit 0 whatever is found

Rules: reach-in (a ui class in a selector's non-last compound: the rule styles something inside a component),
restyle (the selector's subject carries a ui class and the rule sets more than placement: margin, inset, position,
z-index, order, grid and flex placement, sizes, display: none), important (any !important).

forspring-ui-check tokens [--allow <file>] [--json] [--report] <path>...

Finds the vars a product's CSS reads that nothing defines, and the colours it writes by hand. Paths as for overrides (.css files, and
<style> blocks in .ts/.tsx/.js/.html). ui's own vars are read from its CSS; a var declared in any scanned file counts as defined.
--allow   as for overrides; the entry's "selector" is the var name for unknown-var, the rule's selector for raw-colour
--json    the result as JSON on stdout
--report  the counts per rule and per file, and how many each allowlist covers; exit 0 whatever is found

Rules: unknown-var (a var(--name) defined in neither ui's CSS nor a scanned file; a fallback does not excuse it),
raw-colour (a hex, rgb()/hsl()/oklch()/color() or named colour on an ordinary property; a custom property's value,
keywords, url(), and colours built from var()s are fine).

${WAIVERS_USAGE}`;
function printOverrides(r, report) {
    if (report) {
        console.log(`overrides: ${OVERRIDE_RULES.map((k) => `${k} ${r.counts.rules[k]}`).join(', ')} (scanned ${r.scanned} file${r.scanned === 1 ? '' : 's'})`);
        console.log(`  ${OVERRIDE_RULES.map((k) => k.padStart(9)).join(' ')} ${'allowed'.padStart(9)}  file`);
        const rows = Object.entries(r.counts.files).sort((a, b) => OVERRIDE_RULES.reduce((n, k) => n + b[1][k] - a[1][k], 0));
        for (const [file, c] of rows)
            console.log(`  ${OVERRIDE_RULES.map((k) => String(c[k]).padStart(9)).join(' ')} ${String(r.counts.allowed[file] ?? 0).padStart(9)}  ${file}`);
        return;
    }
    for (const f of r.findings)
        console.log(`${f.file}:${f.line}: ${f.rule}: ${f.selector}${f.property ? ` { ${f.property} !important }` : ''}`);
    for (const p of r.problems)
        console.log(`allowlist: ${p}`);
    if (r.allowed.length)
        console.log(`allowed (${r.allowed.length}): ${[...new Set(r.allowed.map((f) => `${f.file} (${f.rule})${f.bySelector ? ` ${f.selector}` : ''}`))].join(', ')}`);
    for (const e of r.unused)
        console.log(`allowlist: unused entry ${e.file} (${e.rule})${e.selector ? ` ${e.selector}` : ''}, tick ${e.tick}: remove it`);
    console.log(r.ok
        ? `overrides: no rule reaches into a ui component (scanned ${r.scanned} file${r.scanned === 1 ? '' : 's'})`
        : `overrides: ${r.findings.length} finding${r.findings.length === 1 ? '' : 's'} (scanned ${r.scanned} file${r.scanned === 1 ? '' : 's'}): ask for a ui option or move the rule into ui, or allowlist with a tick`);
}
function printTokens(r, report) {
    const n = `scanned ${r.scanned} file${r.scanned === 1 ? '' : 's'}`;
    if (report) {
        console.log(`tokens: ${TOKEN_RULES.map((k) => `${k} ${r.counts.rules[k]}`).join(', ')} (${n})`);
        console.log(`  ${TOKEN_RULES.map((k) => k.padStart(11)).join(' ')} ${'allowed'.padStart(9)}  file`);
        const rows = Object.entries(r.counts.files).sort((a, b) => TOKEN_RULES.reduce((m, k) => m + b[1][k] - a[1][k], 0));
        for (const [file, c] of rows)
            console.log(`  ${TOKEN_RULES.map((k) => String(c[k]).padStart(11)).join(' ')} ${String(r.counts.allowed[file] ?? 0).padStart(9)}  ${file}`);
        return;
    }
    for (const f of r.findings)
        console.log(`${f.file}:${f.line}: ${f.rule}: ${f.selector}${f.property ? ` { ${f.property} }` : ''}: ${f.text}`);
    for (const p of r.problems)
        console.log(`allowlist: ${p}`);
    if (r.allowed.length)
        console.log(`allowed (${r.allowed.length}): ${[...new Set(r.allowed.map((f) => `${f.file} (${f.rule}) ${f.selector}`))].join(', ')}`);
    for (const e of r.unused)
        console.log(`allowlist: unused entry ${e.file} (${e.rule})${e.selector ? ` ${e.selector}` : ''}, tick ${e.tick}: remove it`);
    console.log(r.ok
        ? `tokens: every var is defined and no colour is written by hand (${n})`
        : `tokens: ${r.findings.length} finding${r.findings.length === 1 ? '' : 's'} (${n}): use ui's tokens, or allowlist with a tick`);
}
async function main(argv) {
    const [check, ...rest] = argv;
    if (check === '--help' || check === '-h') {
        console.log(`${USAGE}\n\n${MCP_USAGE}`);
        return 0;
    }
    if (check === 'mcp-discovery')
        return mcpDiscoveryMain(rest);
    if (check === 'waivers')
        return waiversMain(rest);
    if (check !== 'org-lists' && check !== 'overrides' && check !== 'tokens') {
        console.error(`forspring-ui-check: unknown check ${JSON.stringify(check ?? '')}\n\n${USAGE}`);
        return 64;
    }
    let allow;
    let json = false;
    let report = false;
    const roots = [];
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === '--allow') {
            allow = rest[++i];
            if (!allow) {
                console.error(`forspring-ui-check: --allow needs a file\n\n${USAGE}`);
                return 64;
            }
        }
        else if (a === '--json')
            json = true;
        else if (a === '--report' && check !== 'org-lists')
            report = true;
        else if (a.startsWith('-')) {
            console.error(`forspring-ui-check: unknown option ${a}\n\n${USAGE}`);
            return 64;
        }
        else
            roots.push(a);
    }
    if (roots.length === 0) {
        console.error(`forspring-ui-check: name the paths to read\n\n${USAGE}`);
        return 64;
    }
    if (check === 'tokens') {
        const r = checkTokens(roots, { cwd: process.cwd(), allow });
        const bad = pathProblem(roots, r);
        if (bad) {
            console.error(`forspring-ui-check: ${bad}`);
            return 64;
        }
        if (json)
            console.log(JSON.stringify(r, null, 2));
        else
            printTokens(r, report);
        return report || r.ok ? 0 : 1;
    }
    if (check === 'overrides') {
        const r = checkOverrides(roots, { cwd: process.cwd(), allow });
        const bad = pathProblem(roots, r);
        if (bad) {
            console.error(`forspring-ui-check: ${bad}`);
            return 64;
        }
        if (json)
            console.log(JSON.stringify(r, null, 2));
        else
            printOverrides(r, report);
        return report || r.ok ? 0 : 1;
    }
    const r = checkOrgLists(roots, { cwd: process.cwd(), allow });
    const bad = pathProblem(roots, r);
    if (bad) {
        console.error(`forspring-ui-check: ${bad}`);
        return 64;
    }
    if (json)
        console.log(JSON.stringify(r, null, 2));
    else {
        for (const f of r.findings)
            console.log(`${f.file}:${f.line}: ${f.rule}: ${f.text}`);
        for (const p of r.problems)
            console.log(`allowlist: ${p}`);
        if (r.allowed.length)
            console.log(`allowed (${r.allowed.length}): ${[...new Set(r.allowed.map((f) => `${f.file} (${f.rule})`))].join(', ')}`);
        for (const e of r.unused)
            console.log(`allowlist: unused entry ${e.file} (${e.rule}), tick ${e.tick}: remove it`);
        console.log(r.ok
            ? `org-lists: no own org list (scanned ${r.scanned} file${r.scanned === 1 ? '' : 's'})`
            : `org-lists: ${r.findings.length} finding${r.findings.length === 1 ? '' : 's'} (scanned ${r.scanned} file${r.scanned === 1 ? '' : 's'}): draw org lists with @forspring/ui's orgList() / orgPicker() / chooseOrgPage(), or allowlist with a tick`);
    }
    return r.ok ? 0 : 1;
}
process.exitCode = await main(process.argv.slice(2));
