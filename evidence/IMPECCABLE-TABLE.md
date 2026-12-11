# Impeccable trial, part 1 (lead-brand t4g, 11 Dec 2026): table first, nothing ported yet
Pinned: `impeccable@4.11.1` (npm, published 26 Nov 2026, 15 days old; engine binary `@impeccable/cli-linux-x64@0.1.31`, Apache-2.0). Run on ralph in a throwaway dir (session scratchpad, outside every repo), `npm install --ignore-scripts`, telemetry off (IMPECCABLE_NO_TELEMETRY=1, DO_NOT_TRACK=1), its config/cache dir inside the throwaway dir. Raw output: scratchpad `impeccable-trial/out/` (impN-1280/390.json, kitN.json).

## Supply chain, what I read
- npm metadata: one maintainer on the main package (paulbakaus), two on the binary package (paulbakaus, abdulwahabone); the earlier versions list the same maintainer. dist signatures present; no npm provenance attestation shown. The main package has NO install/preinstall/postinstall script (the scripts listed are the author's dev scripts, never run on install); 7 files, 53 KB; 5 optionalDependencies (platform binaries), none else.
- I read the whole shim `cli/bin/cli.js` (141 lines): it only locates the platform binary (env var, the platform package, a version-pinned cache, or a download from github.com/pbakaus/impeccable releases that must match `skill/scripts/engine-checksums.txt` or is refused, fail closed) and execs it. I checked the installed binary's sha256 against that manifest: identical (01c64286...).
- The engine is a 25 MB prebuilt native binary: I did NOT audit its code. I looked at its strings: telemetry exists ("roll API" anonymous usage, off with `impeccable telemetry off`, DO_NOT_TRACK=1 or IMPECCABLE_NO_TELEMETRY=1; I set both), a local dev server on localhost for its live mode (not started), a vendored modern-screenshot library and fonts. No other hosts found in strings. I did not watch its network traffic. Newer 4.13.x exists (2 days old); I did not use it (age rule).
- It needs a Chromium for URL scans: I gave it Playwright's with ralph's standard args (--no-sandbox --font-render-hinting=none).
- Verdict for use on ralph with these settings: OK for a trial; for a hook in product repos or CI we should vendor a pinned binary hash and block telemetry in the environment (decision for part 4).

## Scope done
62 rules (`detect --list-rules`): 37 "slop" tells and 25 "quality" rules. Run at 1280 and 390 on 5 public pages next to our kit audit (`ui-audit`, kit main 0339a58, same URLs, 1280 light): the live sign-in, the kit demo, sitespring.app, forspring.ai (read-only scan), the chefswiz DRAFT preview (INTERNAL ONLY; nothing from it leaves this file's findings in generic terms).
NOT done yet: the three signed-in screens (AppSpring console, DataSpring console, PulseSpring board): they need a logged-in browser; impeccable can scan one through `--cdp` against a running Chromium. I do that next with the stand-in sign-in scripts unless you say skip.
"True or false" below is my reading of the finding's own text and selector (I did not look at each in a picture); marked `read` = from the output, `?` = needs a look.

## Table (hits = findings over the 5 pages at both widths, distinct elements)
| rule | hits (page) | true or false | does OUR kit audit catch it | port? |
|---|---|---|---|---|
| cream-palette | 2 (sign-in, demo) | FALSE for us: it is our own Paper `#f3f1ec` (palette v2, D-118). Useful only on customer sites | no (and should not) | no for kit; maybe an opt-in "sites" rule |
| icon-tile-stack | 6 (demo product cards) | TRUE by the rule's definition (a 40px icon tile above an h2), but it is the kit demo's own product-card pattern; for customer SITES it is the generic AI tell | no | yes, sites only |
| kicker-above-heading | 1 (demo: the notice label "Fejl" above "Ret disse felter") | FALSE for the kit (the notice label is a designed part, D-44); TRUE as a tell on a marketing page | no | sites only, exempt kit notices |
| nested-cards | 2 (demo: approval changes list inside a card) | ? needs a look | partly: `surface-distinct`, `radius-consistency` skip nested surfaces by design | ? |
| bounce-easing | 2 (demo spinner; forspring.ai `cubic-bezier(.34,1.6,.5,1)`) | demo spinner: FALSE (a spin, not a bounce); forspring.ai: TRUE (overshoot easing) | no | yes (cheap) |
| straggler (one short word alone on the last line) | 9 (demo 390 "kr.", sitespring.app "checksum.", "sidebygger.", chefswiz "produktionskøkkener.", "advarsel.") | TRUE (read), small | no (`orphan-glyph` is for a lone symbol; it reported none of these) | yes: a real, visible fault we miss |
| unbalanced-heading | 4 (sitespring.app 1, chefswiz 3) | TRUE (read: last line 7% to 32% of the line above) | no | yes |
| oversized-h1 | 1 (sitespring.app: 96px, 95 characters, 57vh) | TRUE (read) | partly: `font-size` errors (46 on that page) flag sizes off our ladder, not the length | yes for sites |
| line-length | 4 (sitespring.app 91 to 97 characters) | TRUE (read) | yes, `measure` (12 warnings there) | no (we have it) |
| low-contrast | forspring.ai 26 (8 at 1280, 18 at 390), e.g. `#b4b4b4` on `#fefefe` 2.1:1 | TRUE (read; ratios are computed); some are deliberately dimmed rows (`gh__row.dim`) | yes, `contrast` + `axe` (94 and 84 errors on that page); impeccable also measures text over images/layers ("pixel contrast") which we do not | maybe: the layered-pixel part |
| gradient-text | 1 (forspring.ai `p.sf__big`) | TRUE (read: `background-clip: text` + gradient; its own contrast reads 1.2:1 at the darkest stop) | no | yes; and look at forspring.ai (it is our own page) |
| tight-leading | 1 (forspring.ai 390: 1.25x, needs 1.3) | TRUE (read, borderline) | no (our README has leading tokens; no rule) | yes |
Not triggered on these pages: text-occlusion, text-overflow, content-hidden-at-rest, skipped-heading, heading-rhythm, flat-type-hierarchy, cramped-padding, broken-image, script-error, gray-on-color, dark-glow, ai-color-palette, hero-eyebrow-chip (they are in cos's candidate list: no hit here, so no evidence yet that they find a fault we miss; the signed-in pages may).

## What our kit audit said on the same pages (for contrast of coverage)
sign-in 4 (form-rhythm error x4); demo 20 (contrast review); sitespring.app 374 (palette 282 warnings, font-size 46, spacing 12, measure 12, ai-slop 8 ...); forspring.ai 1386; chefswiz draft 632 (palette 354, font-family 148, control-wrap 80). On customer sites most of ours is brand-bound noise (`palette`, `font-family`, `spacing` are rules for OUR suite): on chefswiz's draft impeccable gives 3 findings (all typographic, all real by my reading) where ours gives hundreds that do not apply. So for SITES the general rules are worth more than ours; for our own screens ours finds more (contrast, spacing, radius).
NOT on our side but on theirs, in one line: the faults impeccable found that we miss are all about text shape (stragglers, unbalanced headings, leading, oversized h1) and decoration tells (gradient text, bounce easing, icon tile stacks): none about alignment or spacing, which is where our kit is strong.

## Next (after your word, pace is AHEAD)
(a) the 3 signed-in screens with `--cdp`; (b) port the TRUE+MISSED rules into the kit audit: straggler, unbalanced-heading, oversized-h1 (sites), gradient-text, bounce-easing, tight-leading, icon-tile-stack and kicker (sites only, kit parts exempt): our engine, Danish texts, a NOTICE with credit to Impeccable (Apache-2.0), tests; (c) t1k's site-check section; (d) the before-done hook.

# PART 2 (11 Dec, lead-brand): the network watch and the kit demo pages

## Network: what the run connected to (strace -f of connect and execve, two full runs: sitespring.app, then 8 demo pages x 2 widths)
- Files: scratchpad `impeccable-trial/net/` (strace2.txt, strace3.txt, parse.py).
- The `impeccable` shim and engine process: ONLY `127.0.0.1:<random port>` (its own DevTools link to the Chromium it launched; 16 ports over the 8-page run). No other host, no DNS lookup of its own, no HTTPS to anywhere.
- Everything off-host came from the Chromium processes it launched: DNS through the local resolver `127.0.0.53:53`; the pages' own hosts (Cloudflare addresses 2606:4700...); and Chromium's own background traffic to Google addresses (8.8.8.8 over 443, 142.251.x, 2a00:1450:... and 2001:4860:48xx::, ports 80 and 443): that is the browser's own connectivity, DNS-over-HTTPS and service checks, the same behaviour our own Playwright Chromium has. I attribute them by process (forked browser children, not the impeccable binary) but I did not decode the traffic.
- Telemetry env vars were set; no connection from the engine to any analytics host was seen. Limits: syscall trace shows addresses, not names or content; a run longer than these (other commands such as `impeccable update`, `install`, live mode) was not traced.

## The 3 signed-in screens: NOT run (reason)
`--cdp` needs a Chromium with a DevTools port that already holds a stand-in session. The existing session routes (`test-owner-page`, `test-owner-shot`, `test-owner-shot-app`) are reviewed single-purpose scripts that keep the cookie inside a closed agent-browser run and exit with a text or a picture: none exposes a DevTools port, and editing coordinator/bin in place is not allowed (candidate + diff for cos would be needed). `as-test-person` hands a 15-minute API token to a command, not a web session. So today, as cos allowed: the trial ran on the kit demo pages and the stand-in-free public pages only. If you want the three consoles, the smallest route is a candidate `test-owner-cdp` (same sign-in steps, then the session handed to a Chromium started with --remote-debugging-port on 127.0.0.1, impeccable run, browser closed) for cos to install.

## Kit demo pages (8 pages, 1280 + 390), impeccable next to our audit
Our audit on the 7 component pages at their final URLs: 0 findings on 5, `control-gap` 4 warnings on org-picker, and on `buttons.html`: `form-rhythm` 8 errors, `ai-slop` 8, `contrast` 4 for review; brand guide 54 (font-size 48, grid-orphan 6).
Impeccable on the same pages, without cream-palette (our Paper):
| rule | where | true or false | do WE catch it |
|---|---|---|---|
| straggler | approval 390 ("måned'."), buttons 390, brand guide 1280 (9 captions and list items: "product's.", "code", "fix." ...) | TRUE, visible, one short word alone on a line | no |
| nested-cards | approval changes list, org-picker choices, toast undo on buttons page, brand guide screens | ? a list drawn inside a card is by design in our approval page; the brand guide's `div.card` inside `bg-screen` is a mock screen: FALSE for the kit | no (and probably should stay silent for kit parts) |
| hero-eyebrow-chip | brand guide hero ("Brand guide · v0.108.3" above the h1) | TRUE by definition; it is our own marketing eyebrow (Space Mono, allowed in marketing.md): a brand decision, not a fault | no |
| skipped-heading | brand guide: `<h2>` "Voice and words" followed by `<h4>` | TRUE (read): a real accessibility/outline fault in our own guide | axe has `heading-order` for it but it did not fire in our run (our run uses `--tags` without best-practice for that id): we MISS it today |
| repeating-stripes-gradient | brand guide (decorative stripes) | TRUE by definition; deliberate in the guide's specimen? ? needs a look | no |
| bounce-easing | org-picker (`forspring-arm`), buttons (`forspring-spin`) | FALSE for the spinner; `forspring-arm` ? needs a look | no |
| edge-flush-cards | buttons page 390 (table wrap) | ? | partly (`clip` rules) |
New for the port list: skipped-heading is the one concrete fault found on our OWN kit page that nothing of ours caught. That supports porting it (our engine) next to the six cos named.
