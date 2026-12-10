export type SuiteLang = 'da' | 'en';
export type SuiteProduct = {
    key: 'dataspring' | 'sitespring' | 'appspring' | 'pulsespring' | 'flowspring';
    name: string;
    /** The site's address in each language. */
    url: Readonly<Record<SuiteLang, string>>;
    /** The product's one line, from the hub's docs/brand/vision.md suite table, word for word. */
    line: string;
};
/** Forspring, which every row and llms.txt names first. */
export declare const FORSPRING: {
    readonly name: 'Forspring';
    readonly url: 'https://forspring.ai';
};
/**
 * The products with a site, in vision.md's order. Spring and BrainSpring have no site yet, so they are not
 * listed; add each one here when its site exists, and every site picks it up at its next build.
 */
export declare const SUITE: readonly SuiteProduct[];
/**
 * The footer's suite row as HTML: "Part of Forspring: DataSpring · SiteSpring · ...", each product linked to
 * its site in the page's language, the page's own product plain text with aria-current="page". Styled by
 * components.css .suite-row (muted, the content's small step, a line of its own).
 */
export declare function suiteRow(o: {
    lang: SuiteLang;
    current?: SuiteProduct['key'];
}): string;
/**
 * llms.txt's closing section, "## The Forspring suite", in English as every llms.txt is: the site's own
 * product first in the sentence, then every product's one line and address (the page's own unlinked).
 */
export declare function suiteLlms(o: {
    current?: SuiteProduct['key'];
}): string;
/** Each language's name in itself: a reader looks for their own language's word. */
export declare const LANG_NAMES: Readonly<Record<SuiteLang, string>>;
/**
 * The language switcher (D-88): it shows the language the page IS in, as state ("DA" with a globe), and opens
 * to list every language by its own name, the current one marked (aria-current and a check). Never the other
 * language as a command: a Danish reader who sees "EN" reads it as the page's language. A details element, so it
 * opens with no script; its accessible name is "DA, Sprog: Dansk" / "EN, Language: English": it starts with the code
 * it shows, so a voice user who says "DA" reaches it (WCAG 2.5.3; axe wants the visible words first, D-88). `href` is this page in
 * each language. Styled by lang-switch.css (any site: every look from its own --lang-switch-* properties), which
 * components.css carries in the Forspring look. A site may draw its own switcher instead: the rule is what counts.
 */
export declare function langSwitch(o: {
    lang: SuiteLang;
    href: Readonly<Record<SuiteLang, string>>;
}): string;
/**
 * The sign-in link a promo site shows (cos-approved, Peter 2 Dec): the same static, cacheable `<a>` as ever, "Log ind" /
 * "Sign in", linking to the product's sign-in. `data-session` is the product app's session address
 * (`/.well-known/forspring-session`); `data-signed-in-label` is what the link says when signInAware() has been told, by that
 * address, that this browser is signed in: "Gå til <Product>" / "Go to <Product>", or for forspring.ai "Din konto" / "Your
 * account" (lead-brand words it). With no script, or on any doubt, the link stays "Log ind". Every value is escaped.
 */
export declare function signInButton(o: {
    product: SuiteProduct['key'] | 'forspring';
    lang: SuiteLang;
    signInHref: string;
    sessionUrl: string;
}): string;
/**
 * signInAware()'s script, as text: serve it as a file of the site's own (a strict CSP allows no inline script), or bundle it.
 * For each `a[data-session]` it asks that address with `fetch(url, { credentials: "include" })` and a 2 second timeout. Only
 * when the answer is ok JSON with `signed_in === true` and an `href` that is https and of the same origin as the address does
 * it set the link's text (textContent) to its `data-signed-in-label` and its href to that `href`. Anything else, an error, a
 * timeout, a block, bad JSON, another origin, an http or relative href, leaves "Log ind" as it was. It reads nothing else of the
 * answer. Same-origin is what keeps a customer site on a sibling subdomain from steering the link.
 */
export declare const SIGN_IN_AWARE_SCRIPT = "(() => {\n  document.querySelectorAll(\"a[data-session]\").forEach((a) => {\n    let session;\n    try {\n      session = new URL(a.getAttribute(\"data-session\"));\n    } catch (e) {\n      return;\n    }\n    if (session.protocol !== \"https:\") return;\n    const label = a.getAttribute(\"data-signed-in-label\");\n    const ctl = new AbortController();\n    const timer = setTimeout(() => ctl.abort(), 2000);\n    fetch(session.href, { credentials: \"include\", signal: ctl.signal })\n      .then((r) => (r.ok ? r.json() : null))\n      .then((d) => {\n        if (!d || d.signed_in !== true || typeof d.href !== \"string\" || !label) return;\n        const to = new URL(d.href);\n        if (to.protocol !== \"https:\" || to.origin !== session.origin) return;\n        a.textContent = label;\n        a.setAttribute(\"href\", to.href);\n      })\n      .catch(() => {})\n      .then(() => clearTimeout(timer));\n  });\n})();";
/** SIGN_IN_AWARE_SCRIPT in a <script> tag, with the page's CSP nonce when it has one. Put it once on the page. */
export declare function signInAware(nonce?: string): string;
