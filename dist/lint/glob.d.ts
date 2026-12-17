export declare const globToRegExp: (glob: string) => RegExp;
export declare const matcher: (globs: string[]) => ((path: string) => boolean);
/** Every file under root (posix paths relative to it), sorted, skipping node_modules and .git. */
export declare const walk: (root: string, dir?: string) => string[];
