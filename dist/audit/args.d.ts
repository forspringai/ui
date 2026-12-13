import type { AuditOptions, Refusal } from './types.js';
export declare const USAGE: string;
export type Parsed = {
    opts: AuditOptions;
    format: 'json' | 'text';
    help?: boolean;
} | {
    refusal: Refusal;
    exit: 2 | 64;
    format: 'json' | 'text';
};
export declare function parseSize(s: string): number | null;
export declare function parseArgs(argv: string[], products: readonly string[], env?: Record<string, string | undefined>, cwd?: string): Parsed;
export declare function redactor(cookie: string | undefined): (text: string) => string;
