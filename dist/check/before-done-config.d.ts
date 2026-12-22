export declare const CHECK_KEYS: readonly ['base', 'start', 'built', 'ready', 'pages', 'profile', 'cookieEnv', 'allowOrigins', 'waitFor', 'globs', 'budgetJs', 'product', 'marketing', 'richApp', 'allowStatus', 'observeUntil'];
export type CheckConfig = {
    base: string;
    start?: string;
    /** The folder a build writes and `start` serves (D-285), relative to the repo root. */
    built?: string;
    ready: string;
    pages: string[];
    profile: 'app' | 'site';
    cookieEnv?: string;
    allowOrigins: string[];
    waitFor?: string;
    globs: {
        include: string[];
        exclude: string[];
    };
    budgetJs?: string;
    product?: string;
    marketing: boolean;
    richApp: boolean;
    allowStatus: number[];
    observeUntil?: string;
};
/**
 * Reads `.forspring-ui-check.json` in repoRoot. A missing file is the defaults (base http://127.0.0.1:4321, no pages, no
 * start). Every refusal is one problem string naming the file and the key; the first one found. `today` is for tests.
 */
export declare function readCheckConfig(repoRoot: string, today?: Date): {
    config: CheckConfig;
} | {
    problem: string;
};
/** Is this repo-relative path a UI file: it matches an include glob (default plus the file's) and no exclude glob? */
export declare function isUiFile(relPath: string, config: CheckConfig): boolean;
/**
 * The pages to audit for a change: the first PAGES_MAX listed (mapping a route file to its path is not done yet, so the change
 * does not choose), the rest counted as skipped; with no pages listed, the ready path.
 */
export declare function choosePages(config: CheckConfig, _changedPaths: readonly string[]): {
    pages: string[];
    skipped: number;
};
type ResolveOptions = {
    /** Repo-relative files the change touches; dist/ older than the newest of them gets a note. */
    changedPaths?: readonly string[];
    /** How long a started server may take to answer (default 20 s). */
    startWaitMs?: number;
};
type Resolved = {
    base: string;
    urls: string[];
    stop(): Promise<void>;
    note?: string;
};
type Problem = {
    problem: string;
    stale?: true;
};
/**
 * Finds the pages' server, first hit wins: the file's `start` on a free port of its own (D-191), a server already answering
 * on base (only when there is no start), the repo's dist/ served here. `stop()` ends what this started.
 */
export declare function resolvePages(config: CheckConfig, repoRoot: string, opts?: ResolveOptions): Promise<Resolved | Problem>;
export {};
