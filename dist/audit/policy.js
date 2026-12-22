// The audit's policy (D-157): the UI basics findings are errors by default, and no flag turns them back into warnings or drops
// a basics rule. A finding that is a false alarm gets a waiver: an entry in the repo's own .forspring-ui-allow.json (the file
// the forspring-ui-check rules read) that names the one finding (rule, page, selector), why it stands (20 characters or more,
// not a stock phrase), who owns it and the tick that removes it. Every run lists the waivers it applied with their reasons,
// a waiver that matched nothing as stale, and one headline: "errors E, warnings W, for review R, waived V".
import { existsSync, readFileSync } from 'node:fs';
import { squash } from '../check/overrides.js';
/** The UI basics rules: errors by default (kit-class is review), never dropped by an option (D-157). */
export const BASICS_RULES = [
    'check-shape',
    'row-action-centre',
    'control-padding',
    'line-clip',
    'kit-leak',
    'kit-class',
    'control-wrap',
    'bar-gap',
    'viewport-spacing',
    'radius-consistency',
    'measure',
    'row-action-size',
    'orphan-glyph',
    'button-gap',
    'hit-area',
    'looks-like-control',
    'bar-overlap',
    'bar-one-look',
    'one-sided-border',
    'control-radius',
    'control-height',
    'text-wrap',
    'vague-link-text',
    'card-flat',
    'doll-min-size',
    'one-lockup',
    'stretched-image',
    'oversized-h1',
    'gradient-text',
    'bounce-easing',
    'tight-leading',
    'skipped-heading',
    'icon-tile-stack',
    'kicker-above-heading',
    'section-rhythm',
    'section-grounds',
    'one-dark-surface',
    'one-cta',
    'suite-row',
    'signin-link',
    'heading-colour',
    'marketing-motion',
    'canvas-motion',
    'reduced-motion',
    'marketing-type',
    'product-name',
    'chrome-tone',
    'face-by-role',
    'row-control-baseline',
    'status-needs-word',
    'focus-ring',
    'accent-heading',
    'alt-says-nothing',
    'page-head',
    'asset-format',
    'skip-link',
    'content-width',
    'one-h1',
    'dialog-fit',
    'one-language',
    'ladder-role',
    'notice-touch',
    'stacked-touch',
    'edge-align',
    'row-align',
    'table-scroll-needless',
    'cell-baselines',
    'table-last-control-visible',
    'empty-width',
    'page-overflow-x',
    'width-mismatch',
    'cell-two-facts',
    'table-header-cells',
    'short-value-wraps',
    'row-overlap',
    'card-padding-even',
    'one-current',
    'bar-word-cut',
    'ghost-filled',
    'em-dash',
    'exclamation-mark',
    'emoji',
    'heading-number',
    'heading-comma',
    'many-commas',
    'alt-text',
    'text-opt-out',
];
/**
 * The rules only `--profile site` adds: the one list the --help text is built from and the test checks against audit.ts.
 * `how` says where audit.ts gates the rule: 'measure' (SITE_MEASURES, run in the page and each frame), 'marketing' (SITE_MARKETING_MEASURES,
 * only with --marketing too) or 'page' (a check of the page's head or footer, or across pages; gated by hand in audit.ts).
 * Gate a new site-profile rule in audit.ts AND add it here with its short help line; test/audit-policy.test.ts fails when they differ.
 */
export const SITE_PROFILE_RULES = [
    { rule: 'icon-tile-stack', how: 'measure', help: '3 cards with an icon tile above the heading' },
    {
        rule: 'kicker-above-heading',
        how: 'measure',
        help: 'a small label above the heading in 2 sections or more',
    },
    {
        rule: 'section-rhythm',
        how: 'measure',
        help: 'a section without 64 px above and below (40 px on a phone, 24 px at the sides) (D-167)',
    },
    {
        rule: 'section-grounds',
        how: 'measure',
        help: 'two muted sections in a row (D-167)',
    },
    {
        rule: 'one-dark-surface',
        how: 'measure',
        help: 'more than one dark section on a light page (D-167)',
    },
    {
        rule: 'heading-colour',
        how: 'measure',
        help: 'a heading in a colour the kit does not give headings',
    },
    {
        rule: 'asset-format',
        how: 'measure',
        help: 'a font without swap, a png or jpeg, an image over 2x its drawn width (D-180)',
    },
    {
        rule: 'one-cta',
        how: 'measure',
        help: "the page's primary-filled actions are one wording, one destination (D-203)",
    },
    {
        rule: 'content-width',
        how: 'measure',
        help: 'a block of main wider than 1200 px of content (D-168)',
    },
    {
        rule: 'suite-row',
        how: 'page',
        help: "the footer holds suiteRow()'s row, in the page's language (D-201)",
    },
    {
        rule: 'page-head',
        how: 'page',
        help: 'description, canonical, og:url and og:image present and right (D-177)',
    },
    {
        rule: 'head-unique',
        how: 'page',
        help: 'no two pages of a run share a description or a share image (D-204)',
    },
    {
        rule: 'marketing-motion',
        how: 'marketing',
        help: 'with --marketing too: an animation of 400 to 1200 ms that eases out (D-209)',
    },
    {
        rule: 'canvas-motion',
        how: 'marketing',
        help: 'with --marketing too: a canvas is aria-hidden, no WebGL, no redraw at its size while idle (D-210)',
    },
    {
        rule: 'reduced-motion',
        how: 'marketing',
        help: 'with --marketing too: no non-chrome animation still runs under prefers-reduced-motion: reduce (D-211)',
    },
];
export const ALLOW_FILE = '.forspring-ui-allow.json';
/** A waiver's reason says why this finding is wrong or must stand: at least this many characters. */
export const REASON_MIN = 20;
/** Phrases that say nothing about the finding; a reason holding one is refused. */
export const REFUSED_PHRASES = ['kit noise', 'false alarm', 'by design'];
const text = (v) => typeof v === 'string' && v.trim() !== '';
/** A real calendar date written YYYY-MM-DD (D-194). */
export function isDate(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v))
        return false;
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
/**
 * Reads the audit's waivers from the allow file: the entries with a `page` (an entry with a `file` is a forspring-ui-check
 * rule's). Problems for each waiver the CLI refuses: no rule, page or selector; a reason under REASON_MIN characters or with a
 * refused phrase; no owner; no tick. A missing file is no waivers.
 */
export function readWaivers(path) {
    if (!existsSync(path))
        return { waivers: [], problems: [] };
    let raw;
    try {
        raw = JSON.parse(readFileSync(path, 'utf8'));
    }
    catch (e) {
        return { waivers: [], problems: [`${path}: not JSON (${e.message})`] };
    }
    if (!Array.isArray(raw))
        return {
            waivers: [],
            problems: [
                `${path}: must be an array (audit waivers: { rule, page, selector, reason, owner, tick })`,
            ],
        };
    const waivers = [];
    const problems = [];
    raw.forEach((e, i) => {
        if (!e || typeof e !== 'object' || !('page' in e))
            return; // a forspring-ui-check entry
        const at = `${path}[${i}]${text(e.rule) ? ` ${e.rule}` : ''}${text(e.page) ? ` on ${e.page}` : ''}`;
        const own = [];
        if (!text(e.rule))
            own.push('no rule');
        if (!text(e.page))
            own.push('no page');
        if (!text(e.selector))
            own.push('no selector (the finding’s selector as the run prints it)');
        if (typeof e.reason !== 'string' || e.reason.trim().length < REASON_MIN)
            own.push(`a reason of ${REASON_MIN} characters or more is needed: say why this finding is wrong or must stand`);
        else {
            const said = REFUSED_PHRASES.find((p) => e.reason.toLowerCase().includes(p));
            if (said)
                own.push(`"${said}" is not a reason: say what the rule misreads on this element and why`);
        }
        if (!text(e.owner))
            own.push('no owner (who answers for the waiver)');
        if (!text(e.tick))
            own.push('no tick; every waiver names the tick that removes it');
        if ('expiry' in e && e.expiry !== undefined && !isDate(e.expiry))
            own.push('expiry must be YYYY-MM-DD');
        if (own.length)
            problems.push(`${at}: ${own.join('; ')}`);
        else
            waivers.push({
                rule: e.rule,
                page: e.page,
                selector: e.selector,
                reason: e.reason.trim(),
                owner: e.owner,
                tick: e.tick,
                ...(isDate(e.expiry) ? { expiry: e.expiry } : {}),
            });
    });
    return { waivers, problems };
}
/** Does a waiver's page name this audited URL: the URL itself, or its path (with the query when the URL has one)? */
function pageIs(page, url) {
    if (page === url)
        return true;
    try {
        const u = new URL(url);
        return page === u.pathname + u.search;
    }
    catch {
        return false;
    }
}
/** The counts: waived findings on their own, every other finding by its severity. */
function tally(pages) {
    const t = { errors: 0, warnings: 0, review: 0, waived: 0 };
    for (const p of pages)
        for (const f of p.findings) {
            if (f.waived)
                t.waived++;
            else if (f.severity === 'error')
                t.errors++;
            else if (f.severity === 'warning')
                t.warnings++;
            else
                t.review++;
        }
    return t;
}
/** "errors E, warnings W, for review R, waived V"; "0 findings" only when all four are 0. */
export function headline(t) {
    return t.errors + t.warnings + t.review + t.waived === 0
        ? '0 findings'
        : `errors ${t.errors}, warnings ${t.warnings}, for review ${t.review}, waived ${t.waived}`;
}
/**
 * The run's result from its pages: each waiver marks the findings it names (same rule, page and selector) as waived, the
 * waivers that matched nothing are stale, and the run is ok when no finding that is not waived is an error.
 */
export function conclude(pages, allWaivers = [], today = new Date()) {
    // A waiver whose expiry is before today is not applied (D-194): its findings count again.
    const day = today.toISOString().slice(0, 10);
    const expired = allWaivers.filter((w) => w.expiry !== undefined && w.expiry < day);
    const waivers = allWaivers.filter((w) => !expired.includes(w));
    const matched = new Map(waivers.map((w) => [w, 0]));
    const out = pages.map((p) => ({
        ...p,
        findings: p.findings.map((f) => {
            const w = waivers.find((x) => x.rule === f.rule && squash(x.selector) === squash(f.selector) && pageIs(x.page, p.url));
            if (!w)
                return f;
            matched.set(w, matched.get(w) + 1);
            return {
                ...f,
                waived: {
                    reason: w.reason,
                    owner: w.owner,
                    tick: w.tick,
                    ...(w.expiry ? { expiry: w.expiry } : {}),
                },
            };
        }),
    }));
    const counts = tally(out);
    return {
        ok: out.every((p) => p.findings.every((f) => f.waived || f.severity !== 'error')),
        headline: headline(counts),
        counts,
        waivers: {
            applied: waivers
                .filter((w) => matched.get(w) > 0)
                .map((w) => ({ ...w, matched: matched.get(w) })),
            stale: waivers.filter((w) => matched.get(w) === 0),
            expired,
        },
        pages: out,
    };
}
/** The waiver lines every text run prints: each applied waiver with its reason, each stale one as a warning. */
export function waiverLines(result) {
    return [
        ...result.waivers.applied.map((w) => `waived  ${w.rule} ${w.page} ${w.selector}: ${w.reason} (owner ${w.owner}, tick ${w.tick}; ${w.matched} finding${w.matched === 1 ? '' : 's'})`),
        ...result.waivers.stale.map((w) => `warning stale waiver ${w.rule} ${w.page} ${w.selector} (owner ${w.owner}, tick ${w.tick}): it matched nothing in this run; remove it`),
        ...result.waivers.applied
            .filter((w) => !w.expiry)
            .map((w) => `waiver without expiry: ${w.rule} ${w.page} ${w.selector}: add one (D-194)`),
        ...(result.waivers.expired ?? []).map((w) => `expired waiver ${w.rule} ${w.page} ${w.selector} (owner ${w.owner}, tick ${w.tick}): fix the cause or ask lead-brand to renew it`),
    ];
}
