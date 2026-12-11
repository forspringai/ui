export declare const WAIVERS_USAGE = "forspring-ui-check waivers [--json] [--review] [<dir>...]\n\nReads <dir>/.forspring-ui-allow.json for each dir (default .; a missing file is \"no file\", not an error) and\nclassifies every entry: \"named audit waiver\" (has a page; rule, page, selector, reason of 20+ characters, owner,\ntick and expiry), \"named check entry\" (has a file and a rule of org-lists, overrides or tokens; reason, owner, tick,\nexpiry), else \"legacy\". For each entry that is not complete it prints the gaps and a proposal: the entry with its fields\nkept and each missing one as \"<fill>\". An entry with no file and no page gets both shapes (\"a person decides\"). It never\nwrites a file (D-194).\n--json    { dirs: [{ dir, entries: [{ index, kind, gaps, proposal }] }] } on stdout\n--review  the weekly review as markdown on stdout: per dir the counts, expired and soon-expiring waivers, reasons with a\n          refused phrase, audit waivers on a basics rule (more than one across dirs: \"kit bug candidate\"), and the entries\n          added in the last 7 days with their commit author when the dir is a git repo. Exit 0 always.\nExit: 0 when every entry is complete, 1 otherwise, 64 on a usage error.";
export type Kind = 'named audit waiver' | 'named check entry' | 'legacy';
export type EntryReport = {
    index: number;
    kind: Kind;
    gaps: string[];
    /** The entry with its fields kept and each missing one "<fill>": one shape, or two (a file entry, a page entry) when a person decides. */
    proposal: Record<string, unknown>[];
    decision?: string;
};
export type DirReport = {
    dir: string;
    file: string;
    missing?: true;
    problem?: string;
    entries: EntryReport[];
};
type Read = {
    report: DirReport;
    raw: unknown[];
};
/** Reads one directory's allow file: a missing file is "no file"; a file that is not a JSON array is a problem. */
export declare function readDir(dir: string): Read;
/** The weekly review as markdown (D-194): never fails; a dir without a file or with a bad one says so. */
export declare function review(dirs: string[], today?: Date): string;
/** The check's entry: argv after `waivers`. `today` is injectable for tests. */
export declare function waiversMain(argv: string[], today?: Date): number;
export {};
