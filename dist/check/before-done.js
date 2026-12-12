#!/usr/bin/env node
// forspring-ui-before-done (D-190): the design check an agent's Stop hook runs. Subcommands: note (PostToolUse: records a
// touched UI file), run (Stop: audits what was noted), settings (prints the hooks block a product pastes into
// .claude/settings.json). Hook JSON arrives on stdin. This tick has note, settings, --help and the shell of run (the host
// refusal and the top-level guard); the audit run itself is tick bd-observe.
//
// Exit codes: 0 is a pass or nothing to do; 2 blocks in Claude Code (exit 1 does not), so a failure of `run` is always 2.
// `note` never blocks: any error exits 0 with one stderr line (a broken note must not stop editing; the Stop hook catches
// an unreadable .pending).
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, realpathSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { isUiFile, readCheckConfig } from './before-done-config.js';
const PENDING = '.forspring-ui-check.pending';
const HELP = `forspring-ui-before-done <note|run|settings> (D-190)

  note       PostToolUse hook: reads the hook JSON on stdin, and if the edited file is a UI file adds it to
             ${PENDING} in the repo root. Never opens a browser, never blocks.
  run        Stop hook: audits the pages for the noted files. Exit 2 blocks the agent; exit 0 passes.
             Refuses on a host named in UI_CHECK_REFUSE_HOSTS (comma list, default "ralph").
  settings   Prints the .claude/settings.json block that wires both hooks.

Page list and options: .forspring-ui-check.json in the repo root (schema/forspring-ui-check.schema.json).
`;
/** What `settings` prints; docs/usage.md holds the same block and a test compares them. */
const SETTINGS = {
    permissions: {
        deny: ['Edit(**/.forspring-ui-allow.json)', 'Write(**/.forspring-ui-allow.json)'],
    },
    hooks: {
        PostToolUse: [
            {
                matcher: 'Edit|Write|MultiEdit',
                hooks: [{ type: 'command', command: 'pnpm exec forspring-ui-before-done note' }],
            },
        ],
        Stop: [
            {
                hooks: [
                    { type: 'command', command: 'pnpm exec forspring-ui-before-done run', timeout: 120 },
                ],
            },
        ],
    },
};
function readStdin() {
    try {
        return readFileSync(0, 'utf8');
    }
    catch {
        return '';
    }
}
function parseHook(text) {
    try {
        const v = JSON.parse(text);
        return typeof v === 'object' && v !== null && !Array.isArray(v)
            ? v
            : {};
    }
    catch {
        return {};
    }
}
const firstLine = (e) => (e instanceof Error ? e.message : String(e)).split('\n')[0] || 'unknown error';
const outside = (rel) => rel === '..' || rel.startsWith(`..${sep}`);
function note() {
    try {
        const hook = parseHook(readStdin());
        const input = hook.tool_input;
        const file = input?.file_path;
        const cwd = typeof hook.cwd === 'string' ? hook.cwd : process.cwd();
        if (typeof file !== 'string' || file === '')
            return;
        const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
            cwd,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        const abs = isAbsolute(file) ? file : join(cwd, file);
        let rel = relative(root, abs);
        if (outside(rel)) {
            // The root git reports is a real path; the file may sit behind a symlink.
            rel = relative(root, join(realpathSync(dirname(abs)), abs.slice(dirname(abs).length + 1)));
        }
        if (outside(rel) || isAbsolute(rel))
            return;
        // A broken page list file is the Stop hook's to report; note falls back to the default globs.
        const read = readCheckConfig(root);
        const fallback = readCheckConfig(join(root, '.none'));
        const config = 'config' in read ? read.config : 'config' in fallback ? fallback.config : undefined;
        if (!config)
            return;
        if (!isUiFile(rel, config))
            return;
        const pendingPath = join(root, PENDING);
        const have = existsSync(pendingPath)
            ? readFileSync(pendingPath, 'utf8').split('\n').filter(Boolean)
            : [];
        if (!have.includes(rel))
            appendFileSync(pendingPath, `${rel}\n`);
        process.stdout.write(`${JSON.stringify({
            hookSpecificOutput: {
                hookEventName: 'PostToolUse',
                additionalContext: `before-done: ${rel} noted; the design check runs when you finish`,
            },
        })}\n`);
    }
    catch (e) {
        process.stderr.write(`before-done: note skipped (${firstLine(e)})\n`);
    }
}
/** The audit itself: filled by tick bd-observe. Returns the exit code. */
function runAudit(_root, _files) {
    return 0;
}
function run() {
    try {
        // Test only: forces the top-level guard (BEFORE_DONE_TEST_THROW=1).
        if (process.env.BEFORE_DONE_TEST_THROW === '1')
            throw new Error('forced test failure');
        const refuse = (process.env.UI_CHECK_REFUSE_HOSTS ?? 'ralph')
            .split(',')
            .map((h) => h.trim().toLowerCase())
            .filter(Boolean);
        const host = hostname().toLowerCase().split('.')[0] ?? '';
        if (refuse.includes(host)) {
            process.stderr.write(`before-done: not on ${host}; run this agent on a worker box\n`);
            return 2;
        }
        const hook = parseHook(readStdin());
        const cwd = typeof hook.cwd === 'string' ? hook.cwd : process.cwd();
        const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
            cwd,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        const pendingPath = join(root, PENDING);
        if (!existsSync(pendingPath))
            return 0;
        let files;
        try {
            files = readFileSync(pendingPath, 'utf8').split('\n').filter(Boolean);
        }
        catch (e) {
            process.stderr.write(`before-done: ${PENDING} is unreadable (${firstLine(e)}). This is not a pass.\n`);
            return 2;
        }
        if (files.length === 0)
            return 0;
        return runAudit(root, files);
    }
    catch (e) {
        process.stderr.write(`before-done: audit could not run (${firstLine(e)}). This is not a pass.\n`);
        return 2;
    }
}
const cmd = process.argv[2];
if (cmd === 'note')
    note();
else if (cmd === 'settings')
    process.stdout.write(`${JSON.stringify(SETTINGS, null, 2)}\n`);
else if (cmd === 'run')
    process.exitCode = run();
else if (cmd === '--help' || cmd === '-h' || cmd === 'help')
    process.stdout.write(HELP);
else {
    process.stderr.write(HELP);
    process.exitCode = 64;
}
