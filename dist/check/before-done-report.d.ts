import type { AuditResult } from '../audit/types.js';
/** One audited page: the path as the run names it and the audit's result for it. */
export type PageRun = {
    path: string;
    result: AuditResult;
};
export type ReportMeta = {
    /** The --cookie-env value, only to redact it from what is printed. */
    cookie?: string;
    /** Wall-clock seconds the run took (clean line). */
    seconds: number;
    /** Extra lines (skipped pages, a dist note) shown after the first line, inside the 20-line cap. */
    notes?: string[];
};
export type ReportSummary = {
    errors: number;
    warnings: number;
    review: number;
    waived: number;
    headline: string;
    /** Unwaived errors per rule, after merging (the log's `rules`). */
    rules: Record<string, number>;
    waiversApplied: number;
    clean: boolean;
};
export declare function formatReport(results: PageRun[], meta: ReportMeta): {
    lines: string[];
    summary: ReportSummary;
};
