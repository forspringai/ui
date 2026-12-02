export type TokenRule = "unknown-var" | "raw-colour";
export declare const TOKEN_RULES: readonly TokenRule[];
export type TokenFinding = {
    file: string;
    line: number;
    rule: TokenRule;
    selector: string;
    property?: string;
    text: string;
};
export type TokenAllow = {
    file: string;
    rule: TokenRule;
    reason: string;
    tick: string;
    selector?: string;
};
export type TokenCounts = {
    rules: Record<TokenRule, number>;
    files: Record<string, Record<TokenRule, number>>;
    /** How many of each file's findings the allowlist covers (the raw counts above stay). */
    allowed: Record<string, number>;
};
export type TokenResult = {
    ok: boolean;
    findings: TokenFinding[];
    allowed: TokenFinding[];
    problems: string[];
    unused: TokenAllow[];
    counts: TokenCounts;
    scanned: number;
    missing: string[];
};
/** Every custom property ui's CSS declares, read from the package's own files at run time (dist/*.css, or css/ and dist/ in the source tree). */
export declare function loadUiVars(dirs?: string[]): Set<string>;
/** Findings in one stylesheet text: its unknown vars (against `known`) and its raw colours. */
export declare function scanTokens(file: string, css: string, known: ReadonlySet<string>): TokenFinding[];
/** Reads the allowlist: this check's entries only; problems for each of them that is malformed or lacks a tick. */
export declare function readTokensAllow(path: string): {
    entries: TokenAllow[];
    problems: string[];
};
/** Scans `roots` (paths relative to `cwd`, or absolute) and applies the allowlist. `uiVars` is ui's own var list (default: read from the package). */
export declare function checkTokens(roots: string[], o: {
    cwd: string;
    allow?: string;
    uiVars?: ReadonlySet<string>;
}): TokenResult;
