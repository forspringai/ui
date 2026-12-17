// forspring-ui-lint (D-251): fails CI when a product writes local styles for tables, tags, buttons, headers or forms.
//
//   forspring-ui-lint [--config <file>] [--root <dir>] [--json]
//   forspring-ui-lint --init-waivers --owner <who> --tick <id> [--days 45]
//
// Exit 0 clean, 1 an unwaived hit, an expired waiver or a stale waiver, 2 a config or usage error.
import { resolve } from 'node:path';
import { CATEGORIES } from './classify.js';
import { ConfigError, configPathFor, initWaivers, lint, readConfig } from './lint.js';
const USAGE = `forspring-ui-lint [--config <file>] [--root <dir>] [--json]
forspring-ui-lint --init-waivers --owner <who> --tick <id> [--days 45]

Reads forspring-ui-lint.json in the current directory (or --config): { "css": [globs of product-owned css],
"sources": [globs of ts/tsx/js/html/md files whose <style> blocks and style="" attributes are read],
"ignore": [globs of vendored files], "waivers": [{ id, file, selector, category, reason, owner, tick, expires }] }.
--init-waivers writes every unwaived hit as a waiver expiring in --days days (default 45).
--root reads another directory than the config's (a config kept outside the repo).
Exit 1: an unwaived hit, an expired waiver, or a waiver that matches nothing. Exit 2: bad config or usage.`;
export const main = (argv, cwd, today, out, err) => {
    const flags = new Map();
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (!a.startsWith('--')) {
            err(`unexpected argument ${a}\n${USAGE}`);
            return 2;
        }
        const takes = ['--config', '--root', '--owner', '--tick', '--days'].includes(a);
        if (takes) {
            const v = argv[++i];
            if (v === undefined) {
                err(`${a} needs a value`);
                return 2;
            }
            flags.set(a, v);
        }
        else if (a === '--json' || a === '--init-waivers' || a === '--help')
            flags.set(a, true);
        else {
            err(`unknown option ${a}\n${USAGE}`);
            return 2;
        }
    }
    if (flags.has('--help')) {
        out(USAGE);
        return 0;
    }
    try {
        const { path, root } = configPathFor(flags.get('--config'), cwd, flags.get('--root'));
        const config = readConfig(path);
        const report = lint(root, config, today);
        if (flags.has('--init-waivers')) {
            const owner = flags.get('--owner');
            const tick = flags.get('--tick');
            const days = Number(flags.get('--days') ?? 45);
            if (typeof owner !== 'string' ||
                typeof tick !== 'string' ||
                !Number.isInteger(days) ||
                days < 1) {
                err('--init-waivers needs --owner, --tick and a whole --days of 1 or more');
                return 2;
            }
            const n = initWaivers(path, config, report, { owner, tick, days, today });
            out(`${n} waiver${n === 1 ? '' : 's'} written to ${resolve(path)}`);
            return 0;
        }
        if (flags.has('--json')) {
            out(JSON.stringify(report, null, 2));
            return report.ok ? 0 : 1;
        }
        for (const h of report.hits)
            if (!h.waiver)
                out(`${h.file}:${h.line}  ${h.category}  ${h.selector}  (${h.declarations} declarations)`);
        for (const w of report.expired)
            out(`waiver ${w.id} EXPIRED on ${w.expires} (owner ${w.owner}, tick ${w.tick})`);
        for (const w of report.stale)
            out(`waiver ${w.id} is STALE: it matches no ${w.category} hit in ${w.file} for "${w.selector}"; remove it`);
        out('');
        out('category  hits  waived  unwaived');
        for (const c of CATEGORIES) {
            const s = report.summary[c];
            out(`${c.padEnd(8)}  ${String(s.hits).padStart(4)}  ${String(s.waived).padStart(6)}  ${String(s.unwaived).padStart(8)}`);
        }
        out(`local-css-lines: ${report.localCssLines}`);
        return report.ok ? 0 : 1;
    }
    catch (e) {
        if (e instanceof ConfigError) {
            err(`forspring-ui-lint: ${e.message}`);
            return 2;
        }
        throw e;
    }
};
