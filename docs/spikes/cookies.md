# Spike: which cookies do our pages set, and what would a "no tracking cookies" check say (inventory row 28, forspring/w5t)

Date: 11 Dec 2026. Spike only: no src, test or decision changes. No D-number (a spike changes no rule); if the verdict is taken up, the next plan numbers it from D-188 up.

## Verdict

**BUILD, small.** The kit's own pages set no cookies at all (0 of 40 pages), so the rule would be green on everything we ship today and it costs little to add. Its worth is as a guard: it catches a product page that starts setting an analytics cookie, which `third-party` alone cannot, because a self-hosted script or a first-party endpoint sets a cookie without any off-origin request.

Two limits come first, and the rule text must say them:

- Inside ui-audit only first-party cookies can ever be set (D-16: every off-origin request is answered 204 and empty, so a third-party tag never runs and never sets a cookie). The rule therefore sees `_ga` only when our own origin sets it, for example from a self-hosted copy of the tag or by the server. A Google tag loaded from google-analytics.com is caught by `third-party`, not by this rule. The two rules do not overlap; that is fine and should be said in docs/usage.md.
- The audit injects the session cookie itself when run with `--cookie` (D-79). Those names must be left out of the check, or every signed-in audit would report its own input.

## Method

A throwaway Playwright 1.64 script (kept in scratch, not committed): for each page a fresh browser context; `addInitScript` wraps the `document.cookie` setter and records name, raw value (first 60 characters) and the stack's first caller frame; `goto` with `networkidle`, wait 2 s, scroll to the bottom and back; then `context.cookies()` for the jar and a `response` listener for every `Set-Cookie` header (name only, with the response URL). The pages were served by `pnpm demo` on 127.0.0.1:4319.

Pages measured (41):

- 7 product demos: `dist/demo/?product=` forspring, spring, sitespring, dataspring, appspring, pulsespring, flowspring.
- 29 files in `dist/demo/pages/` (approval, choose-org, connect, delete-site, lead, no-org, org-picker, and the 8 refused-* reasons, each in da and en where both exist).
- `dist/demo/brand/index.html`, `dist/demo/brand/one-page.html`, `dist/demo/buttons.html`, `dist/demo/theme-preview.html`.
- 1 fixture (below).

## Result 1: the kit's pages

| Pages | Cookies in the jar | `document.cookie` writes | Set-Cookie headers |
| --- | --- | --- | --- |
| 7 product demos | 0 | 0 | 0 |
| 29 pages/*.html | 0 | 0 | 0 |
| brand/index, brand/one-page, buttons, theme-preview | 0 | 0 | 0 |
| **40 kit pages** | **0** | **0** | **0** |

`pnpm demo` is a static file server and sends no `Set-Cookie`; the kit's scripts never touch `document.cookie` (the pages carry a `csrf` hidden *input* with value `demo`, which is a form field, not a cookie). So there is nothing to classify on the kit's pages, and "unknown" is 0 there.

## Result 2: the fixture (proof the script sees both kinds)

Served from a scratch server (127.0.0.1:4399): five cookies by `Set-Cookie` on the page's own response, five written by an inline script. 10 cookies in the jar, 5 hooked writes, 5 Set-Cookie headers: both routes are seen and they add up.

| Name | How set | Domain / path | Expiry | httpOnly | secure | sameSite | Value length | Class | Rule that decided |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sid | Set-Cookie on /page | 127.0.0.1 /  | session | yes | no | Lax | 32 | functional (session) | name has token `sid` |
| csrf | Set-Cookie on /page | 127.0.0.1 / | session | no | no | Strict | 24 | functional (CSRF) | name has token `csrf` |
| __Host-session | Set-Cookie on /page | 127.0.0.1 / | session | yes | yes | Lax | 32 | functional (session) | name prefix `__Host-` |
| lang | Set-Cookie on /page | 127.0.0.1 / | 365 d | no | no | Lax | 2 | functional | name `lang` |
| themepref | Set-Cookie on /page | 127.0.0.1 / | 365 d | no | no | Lax | 4 | **unknown** | no name match; value 4 characters, not id-like |
| _ga | document.cookie, inline script, /page line 3 | 127.0.0.1 / | 730 d | no | no | Lax | 27 | tracking | deny list `_ga` |
| _gid | document.cookie, line 4 | 127.0.0.1 / | 1 d | no | no | Lax | 26 | tracking | deny list `_gid` (expiry irrelevant) |
| _fbp | document.cookie, line 5 | 127.0.0.1 / | 90 d | no | no | Lax | 29 | tracking | deny list `_fbp` |
| uid | document.cookie, line 6 | 127.0.0.1 / | 365 d | no | no | Lax | 24 | tracking | lives over 30 d, value 24 id-like characters, not httpOnly |
| visitor | document.cookie, line 7 | 127.0.0.1 / | 365 d | no | no | Lax | 22 | tracking | same id-like heuristic |

(Chromium reports a session cookie as `expires: -1`; days are rounded from the jar's expiry. The fixture was http, so `secure` is only set where the server asked for `__Host-` and Chromium accepted it on 127.0.0.1.)

Result of the heuristic on the fixture: 10 cookies, 5 functional, 4 tracking, **1 unknown** (`themepref`). Checking it by hand: 4 of 4 trackers found, 0 functional cookies mislabelled, so 0 false alarms and 0 misses on this set. This is a small, hand-made set, so it proves the mechanism, not the rates; there is no real-world sample (below).

## Classification rule tested (order matters)

1. Name matches the deny list: **tracking**. Deny list: `_ga`, `_gid`, `_gat`, `_gcl`, `_fbp`, `_fbc`, `_hj`, `_pk_`, `__utm`, `ajs_`, `mp_`, `_clck`, `_clsk`, `hubspotutk`, `__hs` (prefix match).
2. Name has a functional token (`session`, `sid`, `csrf`, `xsrf`, `lang`, `consent`) or starts `__Host-` / `__Secure-`: **functional**. Match tokens split on `_ - .` and case changes, not substrings, so `residential` is not `sid`.
3. First-party, expires more than 30 days out, value of 16 or more characters of `[A-Za-z0-9._-]`, not httpOnly: **tracking** (an id that follows a person across visits, readable by script).
4. Otherwise **unknown**.

Why deny list first: a tracker named `_ga_session` would otherwise pass as functional. Why functional second, before the id heuristic: a 1-year `lang` or a remember-me cookie is long-lived by design. The weak point is rule 2, because a tracker can be named `sid_visitor`; the deny list and rule 3's value test are the net for that, and rule 3 does not run on a name already matched as functional, so this is a known gap, accepted because the rule is a guard for honest mistakes, not a defence against a hostile page.

## Unknown cookies, and the escape

- Unknown count: 0 of 0 on the 40 kit pages; 1 of 10 on the fixture (`themepref`). Real product pages are the missing sample (below), so 10% is not a rate to rely on.
- Unknown should be a **warning, not an error**: the rule cannot tell, and a finding that fails the run on a guess is what row 28 warned about. The note names the cookie, how it was set (header on which URL, or script line) and what to do.
- Escape: **`--allow-cookie <name>`**, repeatable, a name or a prefix ending `*`, is the better primary route. A waiver (D-157) is `{ rule, page, selector, reason, owner, tick }` per finding per page, with a 20-character reason; a product with a `lang` cookie on 40 pages would need 40 waivers for one decision. The allow flag states it once per product (in the product's audit script), the way `--allow-origin` does for an API on another port. A waiver stays right for a one-off on one page, and should keep working: the rule's findings are ordinary findings, so D-157 applies. The flag must not be able to allow a deny-list name without a reason, so: `--allow-cookie` may not name a deny-list entry (refused, exit 2, like `basics_rule_kept`); a real exception to the deny list takes a waiver with a named reason.

## Where the rule would run

An `audit.ts` rule, in the page run next to the `third-party` loop (`src/audit/audit.ts` around line 2283, after `probePopovers`): it needs the browser context, not the DOM, so it is not a basics measure and needs no `basics-measures.ts` entry. Wiring path: types.ts (rule name), audit.ts (the init script has to be added where the context is created, around line 1861, to record `document.cookie` writes and callers; the jar and Set-Cookie come from `context.cookies()` and the existing `page.on('response')`), policy.ts (severity), test/audit.test.ts with two fixtures (a clean one and one that sets `_ga` and `uid`), docs/usage.md (the flag, the two limits above), docs/decisions.md.

Skip from the check: the names in `opts.cookie` (the audit's own session, D-79), and cookies on origins outside `own`.

Proposed rule text for docs/usage.md: "`tracking-cookie`: after load and a scroll, the page's cookie jar holds no cookie that looks like tracking (a deny-listed name, or a first-party id that lives over 30 days and script can read). A session, CSRF, `__Host-`/`__Secure-`, language or consent cookie is fine. A cookie the rule cannot place is a warning. Allow a name with `--allow-cookie <name>`. Third-party tags never run in the audit (D-16), so `third-party` is the check for those."

## Not measured, and why

- **The suite sites** (forspring.ai, sitespring.app, dataspring.app, appspring.app, pulsespring.app, www.flowspring.app): this box has no route to the internet (`curl https://forspring.ai/` and `https://example.com/` both fail at the TLS handshake). Neither the direct Playwright run nor the `node dist/audit/cli.js <url>` comparison was done. These are the pages where the "unknown" rate and any real session cookie would show, so the **sample that decides the rate is missing**. Re-run the same script with the six hosts added from a box with internet access; the script takes them from an environment flag and needs no change.
- **`node dist/audit/cli.js`**: it exits with `playwright_missing` in this worktree (no `node_modules`), so the audit-side behaviour (D-16 answering off-origin requests, so no third-party cookie) is taken from reading `src/audit/audit.ts` lines 1857 to 1887, not from a run. The Playwright used for the measurement is the main checkout's install, read only.
