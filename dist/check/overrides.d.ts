export type OverrideRule = 'reach-in' | 'restyle' | 'important';
export declare const OVERRIDE_RULES: readonly OverrideRule[];
export type OverrideFinding = {
    file: string;
    line: number;
    rule: OverrideRule;
    selector: string;
    property?: string;
    /** On an allowed finding: every entry covering it names its selector, so a line about it can name it too. */
    bySelector?: true;
};
export type OverrideAllow = {
    file: string;
    rule: OverrideRule;
    reason: string;
    tick: string;
    selector?: string;
};
type OverrideCounts = {
    rules: Record<OverrideRule, number>;
    files: Record<string, Record<OverrideRule, number>>;
    /** How many of each file's findings the allowlist covers (the raw counts above stay). */
    allowed: Record<string, number>;
};
export type OverrideResult = {
    ok: boolean;
    findings: OverrideFinding[];
    allowed: OverrideFinding[];
    problems: string[];
    unused: OverrideAllow[];
    /** The counts of every finding, allowed or not (`--report`). */
    counts: OverrideCounts;
    /** The files read, and the named paths that do not exist. */
    scanned: number;
    missing: string[];
};
/** `src` with every comment turned into spaces (newlines kept, so offsets and lines stay). */
export declare function stripComments(src: string): string;
/** Every class a stylesheet of ui names, read from the package's own copy (next to dist/check, or css/ in the source tree). */
export declare function loadUiClasses(sheet?: 'components.css' | 'marketing.css'): Set<string>;
/** Every finding in one file's text (`file` is how it is reported). */
export declare function scanCss(file: string, css: string, ui: ReadonlySet<string>): OverrideFinding[];
type ValuedDecl = {
    prop: string;
    value: string;
    important: boolean;
    line: number;
};
export type ValuedRule = {
    selectors: string[];
    decls: ValuedDecl[];
    line: number;
};
/** Every style rule with declarations in `src` (comments stripped): selectors, declarations with values, the prelude's line. */
export declare function parseRulesV(src: string): ValuedRule[];
/** The CSS of each `<style>` block in a host file (a template literal in TypeScript, or HTML), padded so line numbers are the host's. */
export declare function styleBlocks(src: string): string[];
export declare function cssFiles(dir: string): Generator<string>;
/** Reads the allowlist: this check's entries only; problems for each of them that is malformed or lacks a tick. */
export declare function readOverridesAllow(path: string): {
    entries: OverrideAllow[];
    problems: string[];
};
/** A selector with its whitespace collapsed: how an entry's selector is compared with a finding's. */
export declare const squash: (s: string) => string;
/** Scans `roots` (paths relative to `cwd`; a directory is walked for .css) and applies the allowlist. */
export declare function checkOverrides(roots: string[], o: {
    cwd: string;
    allow?: string;
    uiClasses?: ReadonlySet<string>;
}): OverrideResult;
export {};
