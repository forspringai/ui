#!/usr/bin/env node
import { type CheckConfig } from './before-done-config.js';
import { type PageRun } from './before-done-report.js';
/** Spec section 3 (cost): 90 s for the whole run, 60 s for one page, by this process's own clock. */
export declare const BUDGET_MS = 90000;
export declare const PAGE_MS = 60000;
export type SpawnResult = {
    code: number | null;
    stdout: string;
    timedOut: boolean;
    /** First line of ui-audit's stderr, for the could-not-run message. */
    stderr?: string;
};
/** Runs one ui-audit with these arguments; kills it after timeoutMs. A parameter so tests need no Chromium. */
export type Spawner = (args: string[], timeoutMs: number) => Promise<SpawnResult>;
/**
 * Runs one child with stdout and stderr captured and kills it after timeoutMs. The child leads its own process group, and a
 * timeout kills the whole group: ui-audit's Chromium children would outlive a plain kill of the node process.
 */
export declare function runChild(file: string, args: string[], timeoutMs: number, cwd?: string): Promise<SpawnResult>;
/** ui-audit run from the repo root, so a relative path in its output or options means the repo's. */
export declare const spawnerFor: (root: string) => Spawner;
export type Outcome = 'clean' | 'findings' | 'skip-budget' | 'could-not-run' | 'stale-build' | 'no-page' | 'refused-host' | 'invalid-input';
/** The ui-audit arguments for one page, from the page list file's options. */
export declare function auditArgs(url: string, c: CheckConfig, root?: string): string[];
export type RunPagesResult = {
    outcome: Outcome;
    runs: PageRun[];
    /** Pages that were chosen, and the paths audited to the end. */
    chosen: string[];
    /** Lines to print before the report: why the run stopped (could not run, invalid input, cut by the budget). */
    messages: string[];
};
/**
 * One ui-audit per page, in order, so a cut knows which pages ran. A page is killed at PAGE_MS (or when the run's 90 s are
 * used up, whichever is first); no page starts once BUDGET_MS have passed. A refused input, a missing browser or an
 * audit that cannot run ends the run: it is not a pass.
 */
export declare function runPages(urls: {
    path: string;
    url: string;
}[], config: CheckConfig, spawner: Spawner, now?: () => number, 
/** When the run's 90 s started (before the server wait); defaults to now. */
startedAt?: number, 
/** The repo root: ui-audit is told its waivers file. */
root?: string): Promise<RunPagesResult>;
export type LogLine = {
    time: string;
    repo: string;
    host: string;
    session: string;
    mode: 'observe' | 'block';
    pages: number;
    audited: number;
    counts: {
        errors: number;
        warnings: number;
        review: number;
        waived: number;
    };
    rules: Record<string, number>;
    ms: number;
    outcome: Outcome;
    blocked: boolean;
    retry: number;
    waiversApplied: number;
};
/** Where the log goes: UI_CHECK_LOG, else forspring-ui-check.log in the git common dir (shared by every worktree). */
export declare function logPath(root: string, env?: NodeJS.ProcessEnv): string;
/** Block mode: anything but a clean run blocks, except an over-budget skip that found no unwaived error. */
export declare function blocksIn(mode: 'observe' | 'block', outcome: Outcome, errorsFound: boolean): boolean;
