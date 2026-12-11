import type { BasicsRule } from './basics-measures.js';
import type { AuditResult, PageResult, Tally, Waiver } from './types.js';
/** The UI basics rules: errors by default (kit-class is review), never dropped by an option (D-157). */
export declare const BASICS_RULES: readonly BasicsRule[];
export declare const ALLOW_FILE = ".forspring-ui-allow.json";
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
export declare function conclude(pages: readonly PageResult[], waivers?: readonly Waiver[]): AuditResult;
/** The waiver lines every text run prints: each applied waiver with its reason, each stale one as a warning. */
export declare function waiverLines(result: Pick<AuditResult, 'waivers'>): string[];
