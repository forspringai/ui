# Spike: measuring marketing motion (inventory row 30)

Verdict: **BUILD**, as a runtime (browser) check in `--profile site`, limited to `--marketing` scope, with chrome motion excluded by animation name and target role. All six checks gave zero false alarms on chrome motion once chrome is bucketed out; check 5 also needs an exclusion for non-visual `steps()` timers. No rule changes in this spike, so no D-number. If BUILD is taken, the next plan numbers it from D-188 up.

Date: 11 Dec 2026. Chromium via Playwright 1.64.0, viewport 1280x800. The script was throwaway and lives in scratch, not in the repo.

## Method

- An init script wraps `HTMLCanvasElement.prototype.getContext` (records '2d', 'webgl', 'webgl2', 'webgpu') and the `width`/`height` setters (counts writes).
- Goto, wait 1 s, `document.getAnimations()`. For each animation: target, `effect.getTiming()` duration, iterations, delay, `playState`, and the target's document top against `innerHeight`. "More than one viewport below the fold" means `top > 2 x innerHeight` (800 px), i.e. at least one full screen beyond the first.
- Easing: for a CSS animation `getTiming().easing` is always `linear` because the easing sits on the keyframes. The script reads `getKeyframes()[].easing`. A first run that used only `getTiming()` reported every easing as linear. That is a trap for the real rule: read the keyframes.
- Idle canvas writes are counted over 3 s with no resize.
- Scroll in 400 px steps to the bottom and re-read the animations.
- Hover probe: hover the first six buttons, links, tabs and summaries and read the transitions (transitions only exist after a state change, so a load-time read sees none).
- Whole run repeated with `reducedMotion: 'reduce'`.
- Bucketing: chrome = target inside `button, a, [role=button|menu|menuitem|tooltip|status|switch|tab], input, select, textarea, label, summary, nav, dialog, .toast, .spinner, .skeleton`. Everything else is marketing.

## Pages measured

34 pages, each loaded with and without reduced motion (68 loads): `dist/demo/brand/index.html`, `test/fixtures/marketing.html`, a fault fixture (scratch), the kit demo `dist/demo/index.html`, `dist/demo/buttons.html`, and the 29 `dist/demo/pages/*.html` files (da and en variants of the account, org and refusal pages).

Not measured: the suite sites (forspring.ai, sitespring.app, dataspring.app, appspring.app, pulsespring.app, www.flowspring.app). The box does not reach the internet (`curl https://forspring.ai` fails with an SSL_ERROR_SYSCALL). **The recommendation has not been tried on a real marketing page.** Both marketing pages in this repo have no motion at all (below).

## Results per page

| Page | Animations at load | Transitions (hover) | Canvases | Idle canvas writes / 3 s | Under reduce |
|---|---|---|---|---|---|
| brand demo | 0 | 0 | 0 | 0 | 0 |
| marketing fixture | 0 | 0 | 0 | 0 | 0 |
| fault fixture | 7 | 1 (150 ms ease) | 3 | 180 (c5) | 2 still running |
| kit demo | 3 distinct | 0 in the six probed | 0 | 0 | 0 |
| kit buttons | 1 distinct | many, all 150 ms `cubic-bezier(0.25,0.1,0.25,1)` (`--ease-standard`) | 0 | 0 | 0 |
| demo pages (27 of 29, no org-picker) | 0 | `a.button` / `button` 150 ms standard ease where a control was probed | 0 | 0 | 0 |
| demo page org-picker (da, en) | 1 | | 0 | 0 | 1 (see check 5) |

Kit demo animations (chrome, all `forspring-` names):

| Target | Name | Duration | Easing | Iterations | playState at load | More than 1 viewport below |
|---|---|---|---|---|---|---|
| `span.skeleton` | forspring-pulse | 1400 ms | ease-in-out | infinite | running | yes (top 5118) |
| `span.spinner` | forspring-spin | 1400 ms | linear | infinite | running | yes (top 11447) |
| `span.changed-value` | forspring-changed | 1400 ms | `cubic-bezier(0.22,1,0.36,1)` | 1 | running, then finished | yes (top 11535) |

Org-picker: `ul.org-picker-list` `forspring-arm`, 1000 ms, `steps(1)`, 1 iteration. It is a click-arming timer with no visual change.

Kit buttons: `span.spinner` forspring-spin 1400 ms linear infinite, top 3818 (below the fold).

Fault fixture (one fault of each kind, plus a clean control):

| Target | Fault | Seen by the script |
|---|---|---|
| `h1.ok-marketing` 600 ms `cubic-bezier(0.22,1,0.36,1)` | none (control) | not flagged by check 1 |
| `h2.f1-short` 200 ms | check 1, duration under 0.4 s | yes |
| `h2.f1-long` 2000 ms | check 1, duration over 1.2 s | yes |
| `h2.f1-linear` 600 ms linear | check 1, easing | yes |
| `h2.f1-easein` 600 ms ease-in | check 1, easing | yes |
| `div#f2` infinite spin, top 2533 | check 2 (and check 1: 3000 ms linear) | yes |
| `canvas#c3` no aria-hidden | check 3 | yes |
| `canvas#c4` `getContext('webgl')` | check 4 | yes |
| `canvas#c5` resized every frame | per-frame resize, 180 writes in 3 s | yes |
| `span.chrome-spinner`, `button.chrome-btn` | chrome, must not be reported | bucketed chrome |
| f2 and the chrome spinner under reduce | check 5 | yes, both still `running` |

## Reduced motion

Kit demo, kit buttons and all demo pages with animations: 0 animations run under reduce (tokens.css sets durations to 0 and components.css turns animations off, as D-27 says). The only exception is the org-picker `forspring-arm` timer, which stays in the list under reduce. It is `steps(1)`, so nothing moves.

## Counts each candidate would report

Per-check counts are the checks as run by the script (marketing bucket only unless stated).

| Check | brand demo | marketing fixture | kit demo | kit buttons | org-picker | fault fixture |
|---|---|---|---|---|---|---|
| 1 marketing duration/easing | 0 | 0 | 1 (changed-value, bucketed as marketing by target) | 0 | 1 (`steps(1)`, 1000 ms) | 5 (4 deliberate plus f2) |
| 1 if applied to chrome too | 0 | 0 | 2 (skeleton, spinner) | 1 | 0 | 1 |
| 2 infinite, more than 1 viewport down | 0 | 0 | 2 (skeleton, spinner), chrome | 1 (spinner), chrome | 0 | 1 |
| 3 canvas without aria-hidden | 0 | 0 | 0 | 0 | 0 | 1 |
| 4 webgl/webgpu context | 0 | 0 | 0 | 0 | 0 | 1 |
| Idle canvas resize (writes > 0) | 0 | 0 | 0 | 0 | 0 | 1 |
| 5 still running under reduce | 0 | 0 | 0 | 0 | 1 (timer) | 2 |

## What the numbers say

1. **Bucket by target alone is not enough.** `span.changed-value` is kit chrome (a value-changed highlight) but its target is a plain span, so a target-role bucket reports it for being 1400 ms. The reliable chrome signal is the animation name: every kit animation is `forspring-*` (`forspring-pulse`, `-spin`, `-changed`, `-arm`). Use both: a chrome target role, or an animation name starting `forspring-`. With both, check 1 and check 2 give zero false alarms on the kit demo, kit buttons and org-picker.
2. **Chrome durations are legitimately outside 0.4 to 1.2 s.** Transitions are 150 ms (`fast`), loops are 1400 ms (`pulse`). Applying check 1 or check 2 to chrome gives 2 false alarms on the kit demo and 1 on kit buttons. Chrome motion is also below the fold on every long kit page, so check 2 without the chrome exclusion is noise. This matches the triage note on row 30: it needs `--marketing` scope.
3. **"Start near the viewport" is not measurable from `getAnimations()`.** A CSS animation starts at load regardless of where its target is: the skeleton at 5118 px was `running` at load. What can be measured is the effect (an infinite animation running on a target more than one viewport below the fold at load), which is check 2. Scroll-triggered starts done in JS (IntersectionObserver adding a class) would show as a new animation after scroll; the script's scroll step did not isolate this, because its "new animation" bookkeeping started empty, so its `newDuringScroll` column is meaningless. Nothing in this repo uses scroll-triggered starts, so this part is untested.
4. **The easing test needs keyframes.** See Method.
5. **A rAF-driven canvas draw loop is invisible to `getAnimations()`.** Only the canvas checks (context type, size writes, aria-hidden) cover canvas. The fault fixture's per-frame resize was counted exactly (180 writes in 3 s, about 60 per second); every other page counted 0.

## Proposed checks and thresholds

All run in a browser, `--profile site`, `--marketing` scope. "Chrome" is excluded as defined above.

| # | Check | Threshold | False alarms on chrome | Verdict |
|---|---|---|---|---|
| 3 | A `<canvas>` without `aria-hidden="true"` (itself or an ancestor) | any | 0 (no canvas in the kit) | BUILD. Static, could also run in the DOM audit without a browser. |
| 4 | `getContext` asked for `webgl`, `webgl2` or `webgpu` | any | 0 | BUILD. Section 10 says no 3D or WebGL libraries. |
| 6 | Canvas `width`/`height` writes with no resize over a 3 s idle window | more than 0 | 0 | BUILD (this is the "resize on resize only" sentence). |
| 1 | Marketing animation duration under 400 ms or over 1200 ms, or easing not ease-out-like | duration 400 to 1200 ms inclusive; easing is `ease-out`, the `motion.ease.out` value (0.22, 1, 0.36, 1), or a cubic-bezier with x1 < x2 and y2 about 1 | 0 once chrome is excluded | BUILD. Read keyframe easing. Treat `steps()` as not an easing (skip). D-163 already covers overshoot. |
| 2 | Infinite animation on a target more than 1 viewport below the fold at load | iterations infinite and top > 2 x innerHeight | 0 once chrome is excluded | BUILD, lowest confidence: it measures running, not "stopped off screen", and no real marketing page has been tried. |
| 5 | An animation still `running` under `reducedMotion: 'reduce'` | any, minus `steps()` timers and zero-duration | 0 with the `steps` exclusion; 1 (org-picker timer) without | BUILD with the exclusion. |

Chrome bucket for all checks: animation name starting `forspring-`, or target inside a control, link, menu, tab, toast, tooltip, status, spinner or skeleton.

## Open items

- Run the script on the six suite sites from a box that reaches the internet; this repo's pages have no marketing motion, so zero false alarms here is weak evidence for checks 1 and 2. Only the fault fixture shows the checks fire.
- Hover transitions were sampled on the first six controls per page. Transitions on tabs, menus, tooltips and toasts were not triggered.
- Confirm the viewer for check 2 should use `2 x innerHeight` (one viewport below the fold) or a different threshold; the brief says "more than one viewport below".
