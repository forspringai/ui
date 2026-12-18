// ui-audit's arguments. A usage error (an unknown flag, no URL) exits 64; a value that is the wrong
// shape (a URL that is not http(s), a budget that is not a size, a product that does not exist)
// exits 2 (suite-standards §6).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { customerTheme, validateTheme } from '../theme.js';
import { CRAWL_PARALLEL_MAX, DEFAULT_THEMES, DEFAULT_WIDTHS } from './audit.js';
import { ALLOW_FILE, BASICS_RULES, readWaivers, SITE_PROFILE_RULES } from './policy.js';
/** Options other tools use to drop rules from a run. ui-audit has none (D-157): one naming a basics rule is refused as such. */
const DROP_OPTIONS = [
    'skip',
    'skip-rule',
    'rules',
    'only',
    'exclude',
    'ignore',
    'disable',
    'except',
];
export const USAGE = `ui-audit <url...> [options]

Audits each page at 1280 and 380 px wide, in light and dark, against @forspring/ui's tokens.

  --budget-js <size>      script files per page, gzipped (default 0; e.g. 20kb for htmx)
  --product <key>         accept only this product's accent (forspring, sitespring, ...)
  --allow <file>          the waivers file (default .forspring-ui-allow.json where the run starts): an entry
                          { rule, page, selector, reason, owner, tick } waives that one finding (D-157). The run
                          refuses a reason under 20 characters or saying "kit noise", "false alarm" or "by design",
                          and an entry with no owner or no tick; a waiver that matches nothing is listed as stale
  --basics-error          accepted and changes nothing: the UI basics findings (check-shape, row-action-centre, ...,
                          one-sided-border) are errors by default (D-157); kit-class stays for review; block-gap is a
                          warning (D-159). No option drops a basics rule or makes it a warning: waive the one finding instead
  --profile <app|site>    app (the default) is the kit's own screens. site is a marketing site on SiteSpring and adds
                          these rules, always errors (D-164). Never for a product screen:
${SITE_PROFILE_RULES.map((r) => `                            ${r.rule}: ${r.help}`).join('\n')}
  --signin-url <url>      the product's sign-in, an http(s) URL or a path such as /login: the page must link it from the
                          header and from the footer, always an error (D-202). Without the flag the rule is silent
  --palette-error        palette findings are errors, not warnings: a colour on a page is a token colour of
                          that page's theme (per product: turn it on when its pages are clean)
  --theme <file>          the app's customer theme JSON (@forspring/ui/theme, D-264): the palette rule also accepts
                          the colours it gives the roles (its accent and label, light and dark, and their shades).
                          The file must pass validateTheme (with --product's key when given); an error stops the run
  --widths <list>         the window widths to audit, in px, separated by commas (default 1280,380). empty-width (D-259)
                          reads only a window of 1920 px or wider, so it runs with --widths 1920,2560; page-overflow-x reads a
                          window of 560 px or narrower, so the default 380 runs it. Each width is a run per theme
  --comma-advice          also report heading-comma and many-commas (review: a comma in a heading, a sentence with
                          four commas or more; the design book's advice, off by default, D-256)
  --marketing             a marketing page: accept the marketing type ladder too (eyebrow 13,
                          lede 20, h3 24, h2 30 to 36, h1 48 to 72); never for a console
  --rich-app              a React app on shadcn: check each known data-slot's radius, min-height
                          and font-size against @forspring/ui/shadcn.css (button 3px, 44px,
                          15px; input 3px; card 6px; dialog 10px; ...)
  --allow-spacing <list>  off-grid spacings in px to accept while migrating (e.g. 2,6,10,14,18)
  --allow-status <list>   HTTP statuses a page may answer with and still be audited (e.g. 403,503
                          for refusal pages); any other status of 400 or over is an error
  --cookie-env <NAME>     send the Cookie header value in environment variable NAME to the audited
                          origins (and each --allow-origin) only, for signed-in pages; never given
                          on the command line, and redacted from the output
  --allow-origin <origin> an origin the page may call, such as its API on another port
                          (http://127.0.0.1:8788); repeatable. Its requests are not third-party
                          findings and get the --cookie-env cookie
  --wait-for <selector>   after load, wait until this element is visible before measuring (for a
                          single-page app); a page-load error if it is not
  --wait-timeout <ms>     how long --wait-for waits (default 30000)
  --settle <ms>           wait this much longer once the page is quiet (default 0). Every page is
                          measured once its network is idle and its DOM has not changed for 300 ms
                          (at most 10 s after load)
  --crawl <depth>         also audit the same-host pages linked from the given ones (<a href>, GET only), up to
                          depth links deep and 50 pages in all, so a new page linked from the product is audited
                          without editing a list. A link whose last path segment names an action (sign-out,
                          delete, approve, export, ...) or that has an action= parameter is never opened (D-87)
  --crawl-parallel <n>    with --crawl, visit this many pages at once: 1 to 4, default 2 (one with --cookie-env, which
                          paces its pages). Run every ui-audit, and every --crawl, through your host's heavy-job
                          wrapper: each page opens a Chromium page and a crawl opens many
  --redlines <dir>        write the alignment red-line report to dir: index.html and a 2x crop of
                          each alignment finding, outlined in red, and each page as audited (light,
                          per width). Only a shared edge or a single-line shared baseline 2 px or
                          more off is an error (D-66, D-79)
  --format json|text      json is the default (also --json); text for a person reading a build
  --help

Every run prints one headline, "errors E, warnings W, for review R, waived V" ("0 findings" when all four are 0), and the
waivers it applied with their reasons.

Exit codes: 0 no errors (a waived one is not an error), 1 findings with severity error, 2 invalid input (a waiver
refused, a basics rule named to drop), 5 Playwright missing, 64 usage.`;
export function parseSize(s) {
    const m = /^(\d+(?:\.\d+)?)\s*(b|kb|k|mb|m)?$/i.exec(s.trim());
    if (!m)
        return null;
    const n = Number(m[1]);
    const unit = (m[2] ?? 'b').toLowerCase();
    return Math.round(n * (unit.startsWith('k') ? 1024 : unit.startsWith('m') ? 1024 * 1024 : 1));
}
export function parseArgs(argv, products, env = {}, cwd = process.cwd()) {
    let format = env.UI_AUDIT_FORMAT === 'text' ? 'text' : 'json';
    const usage = (note) => ({
        refusal: { ok: false, reason: 'usage', note: `${note}. Run ui-audit --help.` },
        exit: 64,
        format,
    });
    const invalid = (reason, note) => ({
        refusal: { ok: false, reason, note },
        exit: 2,
        format,
    });
    const urls = [];
    const flags = new Map();
    const allowOriginArgs = [];
    let help = false;
    let marketing = false;
    let richApp = false;
    let paletteError = false;
    let commaAdvice = false;
    let basicsError = false;
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--help' || a === '-h')
            help = true;
        else if (a === '--json')
            flags.set('format', 'json');
        else if (a === '--marketing')
            marketing = true;
        else if (a === '--rich-app')
            richApp = true;
        else if (a === '--palette-error')
            paletteError = true;
        else if (a === '--comma-advice')
            commaAdvice = true;
        else if (a === '--basics-error')
            basicsError = true;
        else if (a.startsWith('--')) {
            const eq = a.indexOf('=');
            const name = a.slice(2, eq === -1 ? undefined : eq);
            if (name === 'marketing' ||
                name === 'rich-app' ||
                name === 'palette-error' ||
                name === 'comma-advice' ||
                name === 'basics-error')
                return usage(`--${name} takes no value`);
            if (DROP_OPTIONS.includes(name)) {
                const value = eq === -1 ? argv[i + 1] : a.slice(eq + 1);
                const named = (value ?? '')
                    .split(',')
                    .map((s) => s.trim())
                    .filter((s) => BASICS_RULES.includes(s));
                if (named.length)
                    return invalid('basics_rule_kept', `--${name} would drop ${named.join(', ')}: no option drops a UI basics rule or makes it a warning (D-157). Waive the one finding that is wrong in ${ALLOW_FILE} with { rule, page, selector, reason, owner, tick }`);
                return usage(`unknown option --${name}: ui-audit drops no rule; waive a finding in ${ALLOW_FILE}`);
            }
            if (![
                'budget-js',
                'product',
                'allow-spacing',
                'allow-status',
                'cookie-env',
                'allow-origin',
                'wait-for',
                'wait-timeout',
                'settle',
                'crawl',
                'crawl-parallel',
                'format',
                'redlines',
                'profile',
                'signin-url',
                'allow',
                'widths',
                'theme',
            ].includes(name))
                return usage(`unknown option --${name}`);
            const value = eq === -1 ? argv[++i] : a.slice(eq + 1);
            if (value === undefined || value.startsWith('--'))
                return usage(`--${name} needs a value`);
            if (name === 'allow-origin')
                allowOriginArgs.push(value);
            else
                flags.set(name, value);
        }
        else
            urls.push(a);
    }
    if (flags.has('format')) {
        const f = flags.get('format');
        if (f !== 'json' && f !== 'text')
            return usage(`--format is json or text, not ${f}`);
        format = f;
    }
    if (help)
        return {
            opts: { urls, budgetJs: 0, allowSpacing: [], widths: DEFAULT_WIDTHS, themes: DEFAULT_THEMES },
            format,
            help: true,
        };
    if (!urls.length)
        return usage('give at least one URL');
    for (const u of urls) {
        let parsed;
        try {
            parsed = new URL(u);
        }
        catch {
            return invalid('invalid_url', `${u} is not a URL; give an absolute http(s) URL such as http://127.0.0.1:8787/`);
        }
        if (!/^https?:$/.test(parsed.protocol))
            return invalid('invalid_url', `${u} is not http(s); serve the page (fonts do not load from file://)`);
    }
    let budgetJs = 0;
    if (flags.has('budget-js')) {
        const n = parseSize(flags.get('budget-js'));
        if (n === null)
            return invalid('invalid_budget', `--budget-js takes a size such as 0, 20kb or 300kb, not ${flags.get('budget-js')}`);
        budgetJs = n;
    }
    const product = flags.get('product');
    if (product !== undefined && !products.includes(product))
        return invalid('unknown_product', `--product is one of ${products.join(', ')}`);
    // --theme (D-264): an app's customer theme. Read relative to where the run starts, held to validateTheme, and its CSS kept so
    // the palette rule resolves the roles under it.
    let themeCss;
    if (flags.has('theme')) {
        const path = flags.get('theme');
        let file;
        try {
            file = JSON.parse(readFileSync(resolve(cwd, path), 'utf8'));
        }
        catch (e) {
            return invalid('invalid_theme', `--theme ${path} is not a readable JSON file: ${e instanceof Error ? e.message : String(e)}`);
        }
        const themeOptions = product !== undefined ? { product: product } : {};
        const v = validateTheme(file, themeOptions);
        if (!v.ok)
            return invalid('invalid_theme', `--theme ${path} is refused by validateTheme: ${v.errors.map((e) => `${e.code} at ${e.path}: ${e.message}`).join(' | ')}`);
        themeCss = customerTheme(file, themeOptions).css;
    }
    let allowSpacing = [];
    if (flags.has('allow-spacing')) {
        const parts = flags
            .get('allow-spacing')
            .split(',')
            .map((s) => s.trim().replace(/px$/, ''));
        allowSpacing = parts.map(Number);
        if (parts.some((p) => p === '') || allowSpacing.some((n) => !Number.isFinite(n) || n < 0))
            return invalid('invalid_spacing', '--allow-spacing takes px values separated by commas, such as 2,6,10,14,18');
    }
    // --widths (D-259): the windows to audit. A list of whole px values from 200 to 5000, at most 6; the default stays 1280 and 380
    let widths = DEFAULT_WIDTHS;
    if (flags.has('widths')) {
        const parts = flags
            .get('widths')
            .split(',')
            .map((s) => s.trim().replace(/px$/, ''));
        const list = parts.map(Number);
        if (parts.some((p) => !/^\d+$/.test(p)) ||
            list.some((n) => n < 200 || n > 5000) ||
            list.length > 6 ||
            new Set(list).size !== list.length)
            return invalid('invalid_widths', '--widths takes up to six different window widths in px from 200 to 5000 separated by commas, such as 1920,2560');
        widths = list;
    }
    let allowStatus = [];
    if (flags.has('allow-status')) {
        const parts = flags
            .get('allow-status')
            .split(',')
            .map((s) => s.trim());
        allowStatus = parts.map(Number);
        if (parts.some((p) => !/^\d{3}$/.test(p)) || allowStatus.some((n) => n < 400 || n > 599))
            return invalid('invalid_status', '--allow-status takes HTTP statuses from 400 to 599 separated by commas, such as 403,503');
    }
    // The cookie is a session: it comes from the environment, never argv (which other users on the
    // host can read in the process list), and is never echoed, not even in a refusal.
    let cookie;
    if (flags.has('cookie-env')) {
        const name = flags.get('cookie-env');
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
            return invalid('invalid_cookie_env', '--cookie-env takes the name of an environment variable (letters, digits, _), not a cookie');
        cookie = env[name];
        if (!cookie)
            return invalid('cookie_env_unset', `environment variable ${name} is unset or empty; set it to a Cookie header value (name=value; name2=value2)`);
        if (/[\r\n]/.test(cookie))
            return invalid('invalid_cookie', `environment variable ${name} holds a line break; a Cookie header value is one line`);
    }
    // An origin, not a URL: a path would suggest only part of the host is allowed, which it is not.
    const allowOrigins = [];
    for (const o of allowOriginArgs) {
        let u;
        try {
            u = new URL(o);
        }
        catch {
            return invalid('invalid_origin', `--allow-origin takes an origin such as http://127.0.0.1:8788, not ${o}`);
        }
        if (!/^https?:$/.test(u.protocol) ||
            u.pathname !== '/' ||
            u.search ||
            u.hash ||
            u.username ||
            u.password)
            return invalid('invalid_origin', `--allow-origin takes an http(s) origin with no path, such as http://127.0.0.1:8788, not ${o}`);
        if (!allowOrigins.includes(u.origin))
            allowOrigins.push(u.origin);
    }
    const ms = (name, min) => {
        if (!flags.has(name))
            return undefined;
        const v = flags.get(name);
        if (!/^\d+$/.test(v) || Number(v) < min)
            return invalid(`invalid_${name.replace('-', '_')}`, `--${name} takes a whole number of milliseconds${min ? ` from ${min}` : ''}, such as 2000, not ${v}`);
        return Number(v);
    };
    const waitTimeout = ms('wait-timeout', 1);
    if (typeof waitTimeout === 'object')
        return waitTimeout;
    const settle = ms('settle', 0);
    if (typeof settle === 'object')
        return settle;
    const crawlArg = flags.get('crawl');
    if (crawlArg !== undefined &&
        (!/^\d+$/.test(crawlArg) || Number(crawlArg) < 1 || Number(crawlArg) > 5))
        return invalid('invalid_crawl', `--crawl takes a depth from 1 to 5, such as 2, not ${crawlArg}`);
    const parArg = flags.get('crawl-parallel');
    if (parArg !== undefined &&
        (!/^\d+$/.test(parArg) || Number(parArg) < 1 || Number(parArg) > CRAWL_PARALLEL_MAX))
        return invalid('invalid_crawl_parallel', `--crawl-parallel takes a number from 1 to ${CRAWL_PARALLEL_MAX}, such as 2, not ${parArg}`);
    if (parArg !== undefined && crawlArg === undefined)
        return usage('--crawl-parallel needs --crawl');
    const waitFor = flags.get('wait-for');
    if (waitFor !== undefined && !waitFor.trim())
        return invalid('invalid_wait_for', '--wait-for takes a CSS selector, such as main h1');
    const profile = flags.get('profile');
    if (profile !== undefined && profile !== 'app' && profile !== 'site')
        return invalid('invalid_profile', `--profile is app or site, not ${profile}`);
    const signinUrl = flags.get('signin-url');
    if (signinUrl !== undefined && !/^(https?:\/\/[^\s/]+|\/(?!\/))\S*$/i.test(signinUrl))
        return invalid('invalid_signin_url', `--signin-url is an http(s) URL or a path on the site, not ${signinUrl}`);
    const redlines = flags.get('redlines');
    if (redlines !== undefined && !redlines.trim())
        return invalid('invalid_redlines', '--redlines takes a directory, such as alignment-report');
    const allow = flags.get('allow');
    if (allow !== undefined && !allow.trim())
        return invalid('invalid_allow', `--allow takes the waivers file, such as ${ALLOW_FILE}`);
    // D-157: a waiver the policy refuses stops the run before a page is opened.
    const { waivers, problems } = readWaivers(resolve(cwd, allow ?? ALLOW_FILE));
    if (problems.length)
        return invalid('invalid_waiver', `the run refuses these waivers: ${problems.join(' | ')}`);
    return {
        opts: {
            urls,
            budgetJs,
            product,
            marketing,
            richApp,
            paletteError,
            ...(themeCss !== undefined ? { themeCss } : {}),
            commaAdvice,
            basicsError,
            ...(profile === 'site' ? { profile: 'site' } : {}),
            ...(signinUrl !== undefined ? { signinUrl } : {}),
            allowSpacing,
            allowStatus,
            cookie,
            allowOrigins,
            waitFor,
            waitTimeout,
            settle,
            ...(crawlArg !== undefined ? { crawl: Number(crawlArg) } : {}),
            ...(parArg !== undefined ? { crawlParallel: Number(parArg) } : {}),
            widths,
            themes: DEFAULT_THEMES,
            redlines,
            waivers,
        },
        format,
    };
}
/**
 * Takes the cookie, and each value in it, out of text about to be printed. Nothing the audit
 * prints should hold it, but a page or an error message may echo a request header back.
 */
const decoded = (s) => {
    try {
        return decodeURIComponent(s);
    }
    catch {
        return s;
    }
};
export function redactor(cookie) {
    if (!cookie)
        return (t) => t;
    const secrets = [cookie, ...cookie.split(';').map((p) => p.slice(p.indexOf('=') + 1).trim())]
        .filter((s) => s.length >= 4)
        .flatMap((s) => [s, encodeURIComponent(s), decoded(s), JSON.stringify(s).slice(1, -1)])
        .sort((a, b) => b.length - a.length);
    return (t) => secrets.reduce((acc, s) => acc.split(s).join('[redacted]'), t);
}
