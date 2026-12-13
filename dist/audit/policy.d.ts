import type { BasicsRule } from './basics-measures.js';
import type { AuditResult, Finding, PageResult, Tally, Waiver } from './types.js';
/** The UI basics rules: errors by default (kit-class is review), never dropped by an option (D-157). */
export declare const BASICS_RULES: readonly BasicsRule[];
/**
 * The rules only `--profile site` adds: the one list the --help text is built from and the test checks against audit.ts.
 * `how` says where audit.ts gates the rule: 'measure' (SITE_MEASURES, run in the page and each frame), 'marketing' (SITE_MARKETING_MEASURES,
 * only with --marketing too) or 'page' (a check of the page's head or footer, or across pages; gated by hand in audit.ts).
 * Gate a new site-profile rule in audit.ts AND add it here with its short help line; test/audit-policy.test.ts fails when they differ.
 */
export declare const SITE_PROFILE_RULES: readonly {
    rule: Finding['rule'];
    help: string;
    how: 'measure' | 'marketing' | 'page';
}[];
export declare const ALLOW_FILE = ".forspring-ui-allow.json";
/** A waiver's reason says why this finding is wrong or must stand: at least this many characters. */
export declare const REASON_MIN = 20;
/** Phrases that say nothing about the finding; a reason holding one is refused. */
export declare const REFUSED_PHRASES: readonly ['kit noise', 'false alarm', 'by design'];
/** A real calendar date written YYYY-MM-DD (D-194). */
export declare function isDate(v: unknown): v is string;
/**
 * Reads the audit's waivers from the allow file: the entries with a `page` (an entry with a `file` is a forspring-ui-check
 * rule's). Problems for each waiver the CLI refuses: no rule, page or selector; a reason under REASON_MIN characters or with a
 * refused phrase; no owner; no tick. A missing file is no waivers.
 */
export declare function readWaivers(path: string): {
    waivers: Waiver[];
    problems: string[];
};
/** "errors E, warnings W, for review R, waived V"; "0 findings" only when all four are 0. */
export declare function headline(t: Tally): string;
/**
 * The run's result from its pages: each waiver marks the findings it names (same rule, page and selector) as waived, the
 * waivers that matched nothing are stale, and the run is ok when no finding that is not waived is an error.
 */
export declare function conclude(pages: readonly PageResult[], allWaivers?: readonly Waiver[], today?: Date): AuditResult;
/** The waiver lines every text run prints: each applied waiver with its reason, each stale one as a warning. */
export declare function waiverLines(result: Pick<AuditResult, 'waivers'>): string[];
