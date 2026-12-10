export type McpRule = 'metadata' | 'resource-documentation' | 'llms-fetch' | 'section' | 'url' | 'add-line' | 'sign-in';
export type McpFinding = {
    rule: McpRule;
    reason: string;
    url?: string;
};
export type McpResult = {
    ok: boolean;
    findings: McpFinding[];
    resource?: string;
    llms?: string;
};
export type McpOptions = {
    /** The product's origin, e.g. https://acme.example. */
    url?: string;
    /** The product's name as in `claude mcp add ... <name> <url>`. */
    name: string;
    /** The MCP path, for the path-suffixed well-known form (default /mcp). */
    mcpPath?: string;
    /** Offline: an llms.txt file (rule 1 only), with the MCP URL it must name. */
    llms?: string;
    resource?: string;
    /** Per fetch (default 10 s). */
    timeoutMs?: number;
};
export declare const HEADING = "## Connect over MCP";
export declare const SIGN_IN = "Sign in with your Forspring account; your access follows your role in the org.";
export declare const WELL_KNOWN = "/.well-known/oauth-protected-resource";
export declare const USAGE = "forspring-ui-check mcp-discovery --url <origin> --name <name> [--mcp-path /mcp] [--json]\nforspring-ui-check mcp-discovery --llms <file> --resource <url> --name <name> [--json]\n\nChecks that a product tells an agent how to connect over MCP. Live (Node fetch, 10 s per request, redirects followed):\nGET <origin>/.well-known/oauth-protected-resource<mcp-path> (the bare form if that is 404) must be 200 JSON with\nresource_documentation, an absolute URL ending /llms.txt; that URL must answer 200 text/plain and carry, under\n\"## Connect over MCP\":\n  - the MCP URL (the metadata's resource; or the same with its org written <org>; with or without one trailing slash)\n  - the line: claude mcp add --transport http --scope user <name> <url>\n  - the sentence: Sign in with your Forspring account; your access follows your role in the org.\n--name    the name in the claude mcp add line (required).\n--mcp-path  default /mcp; a product with one address per org gives one org's, e.g. /mcp/o/acme (the section may write it /mcp/o/<org>).\n--llms    offline: read this file instead (rule 1 only); --resource names the MCP URL it must carry.\nRules: metadata, resource-documentation, llms-fetch, section, url, add-line, sign-in. Every failing rule is listed.\nExit 0 when nothing is found, 1 on a finding or a network error, 64 on a usage error. Example: --url https://acme.example --name acme";
/** The URLs the section may name: the resource, its org segment written <org>, each with or without one trailing slash. */
export declare function acceptedUrls(resource: string): string[];
/** The "## Connect over MCP" section: from its heading to the next "## " heading or the end. Null without the heading. */
export declare function connectSection(llms: string): string | null;
/** Rule 1 on a body. `resource` is the MCP URL the section must name. */
export declare function checkLlms(llms: string, resource: string, name: string): McpFinding[];
export declare function checkMcpDiscovery(o: McpOptions): Promise<McpResult>;
/** The command line of `forspring-ui-check mcp-discovery`: 0 ok, 1 a finding or a network error, 64 a usage error. */
export declare function mcpDiscoveryMain(rest: string[]): Promise<number>;
