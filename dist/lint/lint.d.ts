import { type Category } from './classify.js';
type Waiver = {
    id: string;
    file: string;
    selector: string;
    category: Category;
    reason: string;
    owner: string;
    tick: string;
    expires: string;
};
export type LintConfig = {
    css: string[];
    sources: string[];
    ignore: string[];
    waivers: Waiver[];
};
export declare class ConfigError extends Error {
}
type Hit = {
    file: string;
    line: number;
    category: Category;
    selector: string;
    declarations: number;
    waiver: string | null;
};
export type Report = {
    hits: Hit[];
    summary: Record<Category, {
        hits: number;
        waived: number;
        unwaived: number;
    }>;
    localCssLines: number;
    expired: Waiver[];
    stale: Waiver[];
    ok: boolean;
};
export declare const readConfig: (path: string) => LintConfig;
export declare const lint: (root: string, config: LintConfig, today: string) => Report;
/** Writes the unwaived hits into the config as waivers expiring in `days` days; returns how many were added. */
export declare const initWaivers: (configPath: string, config: LintConfig, report: Report, o: {
    owner: string;
    tick: string;
    days: number;
    today: string;
}) => number;
export declare const configPathFor: (arg: string | undefined, cwd: string, rootArg?: string) => {
    path: string;
    root: string;
};
export {};
