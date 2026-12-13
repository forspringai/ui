# Spike: can "headings are foreground" be an audit rule? (inventory row 34)

Verdict: **BUILD, as a site-profile rule only, with an empty exempt list for the kit.** On every page the kit owns, the rule reports 0 headings and has 0 false alarms. That is below the DROP line of one false alarm per kit page. The one thing this spike could not measure is real sites (see Limits).

No D-number: a spike changes no rule. If this is taken up, the next plan gives it a number from D-188 up.

## Question

If the audit reported every heading (`h1` to `h6`, `[role=heading]`) whose computed colour is not the `--foreground` role resolved on that element, how many findings would the kit's pages give, and how many would be real faults?

## Method

- A throwaway Playwright script (kept in the scratch folder, not committed) opened each page at 1280 px, once with `colorScheme: light` and once with `dark`.
- For every visible heading it read `getComputedStyle(h).color`. It resolved these roles on the same element through a probe child with `color: var(--<role>)`: `foreground`, `body-foreground`, `muted-foreground`, `primary`, `primary-foreground`, `accent-foreground`, `card-foreground`, `secondary-foreground`, `mark`, `success`, `warning`, `info`, `danger`.
- Because the probe is a child of the heading, a heading inside `[data-theme=dark]` is compared with the dark theme's foreground: that is `foreground` resolved there.
- Context recorded per heading: nearest `[data-theme]`, whether the ground equals the `--muted` / `--card` probe, the ground's luminance, and whether it sits inside `.card`, `.notice`, `.tag`, `.data-state`, `a`, `summary` or `button`.
- The pages were served by `node scripts/demo.ts` on port 4391 from this worktree.

### Roles the tokens really have

- `--body-foreground` exists (`dist/tokens.css:8`, `tokens/role.light.json:17`, `tokens/role.dark.json:17`). `brand/marketing.md` names a real role.
- There are no `--accent-<name>` roles. `--accent` and `--accent-foreground` are neutrals (`#e9e7e0` and `#1f1e1c` in light). The per-product accent is `--primary`, set per `[data-product=...]` for forspring, spring, sitespring, dataspring, appspring, pulsespring and flowspring. So "every `--accent-*`" is the two neutrals, and a product accent heading shows up as `primary`.
- `rg -l accent-heading` finds nothing in this tree (only `WORKER-BRIEF.md`). The D-169 rule is not in this worktree's base, so I could not compare this spike against its exact code.

## Pages measured

41 pages at 1280 px, light and dark: the seven product demos (`dist/demo/?product=` forspring, spring, sitespring, dataspring, appspring, pulsespring, flowspring), `buttons.html`, `theme-preview.html`, 30 `pages/*.html` (da and en), `brand/index.html`, `brand/one-page.html` and `test/fixtures/marketing.html`.

The suite sites (forspring.ai and the rest) were **not measured**: the box has no outbound HTTPS (`curl https://forspring.ai` fails with an SSL_connect error).

## Counts

371 visible headings per scheme, 742 measurements in all. All are native `h1` to `h6` elements; none uses `role=heading`.

| Page group | Headings per scheme | Reported by the rule |
|---|---|---|
| 7 product demos | 41 each (287) | 0 |
| buttons | 3 | 0 |
| theme-preview | 1 | 0 |
| pages/*.html (30) | 41 together | 0 |
| brand/index | 30 | 0 |
| brand/one-page | 6 | 0 |
| fixtures/marketing | 3 | 0 |
| **Total** | **371 (742 with both schemes)** | **0** |

The seven product demos give identical heading counts and colours, because `?product=` changes `--primary` and the heading rule does not read it.

### By computed colour role (742 measurements)

| Role | Count |
|---|---|
| foreground | 742 |
| muted-foreground | 0 |
| primary | 0 |
| accent (any) | 0 |
| body-foreground | 0 |
| other | 0 |

### By context (742 measurements)

| Context | Count | Not foreground |
|---|---|---|
| plain ground | 574 | 0 |
| card | 148 | 0 |
| muted section (ground = `--muted`) | 0 | n/a |
| dark surface (`[data-theme=dark]` or dark ground) | 6 | 0 |
| notice / tag / data-state | 14 | 0 |
| inside a link, `summary` or `button` | 0 | n/a |

The 6 dark-surface headings resolve to `--foreground` of the dark theme (`#f3f1ec`). That also shows the probe resolves a heading on a dark surface correctly. In the light scheme 3 headings are `rgb(243, 241, 236)` (on a dark surface) and in the dark scheme 6 are `rgb(31, 30, 28)` (on a light surface), all of them `--foreground` as resolved on that element.

The kit never styles a heading's colour: `css/components.css` sets size, weight and margin on `h1` to `h6` and leaves `color` to inherit. That is why the count is zero, not luck.

## Can the probe see a fault? (control run)

I injected six headings into every page: `h2` in `--muted-foreground`, `h3` in `--primary`, `h4` in `--body-foreground`, an `h2` on a `data-theme=dark` ground in the right foreground, the same with a light-theme colour (`#1f1e1c`), and an `h4` in a card in `--muted-foreground`. The probe flagged exactly the five wrong ones on all 41 pages in both schemes, and passed the correct dark-surface heading. So the 0 above is a measured 0, not a blind probe.

## Judgement of each reported heading

There are none to judge: 0 findings, so 0 faults and 0 false alarms in the kit.

## Proposed rule (if built)

> **heading-colour**: every `h1` to `h6` and `[role=heading]` takes the computed colour of `--foreground` resolved on that element. Any other colour is reported with the role it matches (`muted-foreground`, `primary`, `body-foreground`, or "no role").

- **Where:** site profile only, not every page. The kit's own pages are clean, so a kit-wide run adds cost and no signal, and a customer's page may have its own reasons (the audit's profile switch already carries that).
- **Exempt list:**
  1. A heading inside a link, `summary` or `button` that takes the control's colour (none occur in the kit).
  2. A heading wholly in `--primary` or an accent: D-169 `accent-heading` reports that, so the new rule should skip it to avoid two findings for one fault.
  3. A heading on a dark surface is not exempt: it passes when it equals `--foreground` resolved there (checked above).
- **Muted-foreground:** do not allow it on `h1` to `h3`. On `h4` to `h6` and on a card's small title I recommend reporting it too, at first. No such heading exists in the kit to argue for an exemption, and `brand/marketing.md` gives `muted-foreground` to the eyebrow, which is not a heading. If a real site needs it, add the exemption then, from a measured case.
- **`body-foreground`:** do not allow it on a heading; marketing.md gives it to running text and the lede.
- **Role lookup:** reuse row 15's lookup. Resolve the roles through a probe child as above, rather than comparing against fixed hex values, so dark surfaces and per-product `--primary` come out right.

## Limits and caveats

- **No real sites.** The suite sites could not be reached, so the false-alarm rate on real marketing pages is unmeasured. The kit's own marketing fixture has only 3 headings. The first build should therefore ship in the site profile at warning level and be run against the six suite sites from a box with internet before it is made an error.
- **Contexts with zero samples:** a heading on a `--muted` ground, inside a link, summary or button, and `[role=heading]` do not occur in the kit's pages. The proposed exemptions for them are reasoned, not measured.
- **Hidden headings:** only visible headings count. A heading inside a closed `details` or a hidden tab panel was not measured.
- **Build:** this worktree has no `node_modules`, so `pnpm build` was not run. The pages measured are the `dist/` already on the box, not rebuilt from this commit; the Playwright used is the one in the main checkout (`/home/dev/workspace/ui`). Port 4319 was already in use by another process, so the demo ran on 4391. Because the kit's heading colour comes from inheritance and `css/components.css` has no heading colour rule, I do not expect a rebuild to change the result, but the lead may want to re-run the script after a fresh build.
- No customer names appear in this report (D-55).
