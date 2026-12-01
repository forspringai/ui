export type Collected = {
    files: string[];
    missing: string[];
};
/** The files under `roots` (resolved against `cwd`, absolute paths as they are): a named file is always read, a directory is
 *  walked by `walk`; roots that do not exist are returned in `missing`. */
export declare function collect(roots: string[], cwd: string, walk: (dir: string) => Iterable<string>): Collected;
/** How a finding names a file: relative to `cwd` (with /) when it is inside it, else absolute. */
export declare function display(cwd: string, abs: string): string;
/** The usage errors of a run, if any: a root that does not exist, or no file scanned. Null when the run is a real one. */
export declare function pathProblem(roots: string[], r: {
    scanned: number;
    missing: string[];
}): string | null;
