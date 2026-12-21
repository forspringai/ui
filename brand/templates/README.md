# Brand templates

Static starting points for email, decks and social images, on the token values (hub tick xl9, ui D-22). The
rules they follow are in [../marketing.md](../marketing.md); this file says what each one is for and how to fill
it. Copy a template, fill it, and keep the copy where the work lives; don't edit these in place for one use.

Placeholders are written `{{name}}`, and each file lists its own in a comment at the top. The rest of the text
is a Danish sample in the voice ([../voice.md](../voice.md)): rewrite it, and copy approved texts from the hub's
[docs/brand/vision.md](https://github.com/forspringai/forspring/blob/main/docs/brand/vision.md) word for word.
Figures are placeholders on purpose: every number needs a source (voice.md section 3).

| File | For | Size |
|---|---|---|
| [email.html](email.html) | Announcements and transactional mail from a product or Forspring | 600 px wide |
| [slides/](slides/) | Every new deck: eight named layouts, footer, notes, a render check | 1920 × 1080 slides |
| [deck.html](deck.html) | The earlier one-file print sheet: title, statement, two columns, numbers, closing. A new deck starts from slides/ | 1920 × 1080 slides |
| [social-1200x630.svg](social-1200x630.svg) | A page's share image (`og:image`), a link post | 1200 × 630 |
| [social-1080x1080.svg](social-1080x1080.svg) | A square social post | 1080 × 1080 |

## email.html

- **Placeholders:** `subject`, `preheader`, `logo_url`, `product_name`, `org_name`, `accent`, `button_url`,
  `company_name`, `company_address`, `unsubscribe_url`.
- **`logo_url`** is an absolute URL to the product's `logo-1200x300.png`, which every product serves from
  `dist/brand/<product>/` (Forspring's own mail uses `forspring`). An email can't load a relative path.
- **`accent`** is the product's light accent from `tokens/accent.json` (Forspring and Spring `#3a4fd1`,
  SiteSpring `#b04616`, DataSpring `#047379`, AppSpring `#6222b6`, PulseSpring `#a3237a`). The button's
  text stays white, which is at least 4.5:1 on every light accent.
  Until it is filled, a browser reads the literal `{{accent}}` in `bgcolor` as a stray green; that is expected.
- **Fill it with a template engine** that escapes what it inserts (the product's own, or `@forspring/ui/html`
  for the strings). Keep the tables and the inline styles; many clients drop `<style>`.
- **Keep it light.** The logo PNG has an ink wordmark on a transparent ground, so the template asks clients
  not to recolour it. Test in the clients the product's customers use before a send.
- **A receipt** has no unsubscribe line; everything else keeps it.

## slides/

Every deck an agent or a person makes for Forspring starts here (ui D-271). From a checkout of this repo, after
`pnpm install`:

```sh
pnpm slides new <folder> --title "Tilbud samme dag"    # writes <folder>/project/, one slide per layout
pnpm slides check <folder>                             # a PNG per slide and report.json in <folder>/check
```

- **`new` makes a deck that needs nothing else:** `deck.json` (the order and the fonts), `deck.css` with the token values
  above its rules, `slides/<id>.html`, and the fonts and lockups under `ds/forspring/`. Don't copy the files in slides/ by
  hand: they hold no token values, fonts or logos.
- **Write the deck:** keep the slides you need, copy one for a second slide of its kind, delete the rest, and set `order`,
  `cover` and `sections` in `deck.json` to match. A slide is one `<section>` whose `id` is its file name.
- **The layouts** (one class on the `<section>`):

  | Class | For |
  |---|---|
  | `deck-cover` | The dark cover, with `dark` |
  | `deck-section` | The start of a part |
  | `deck-steps` | Two columns: steps on the left, cards on the right |
  | `deck-flow` | A row of steps with arrows; `key` is the one that matters, `soon` is not built yet |
  | `deck-diagram` | Boxes, zones and lines, pinned in a `.diagram`; `ext` is somebody else's system |
  | `deck-table` | A table; `num` on a number column's head and cells, `tight` for seven to ten rows |
  | `deck-roadmap` | Periods in order, each with its state as a word |
  | `deck-quote` | A quote and who said it |

  Beside it: `alt` (the soft ground, never two in a row), `big` (larger text on a slide with few words) and
  `product-<key>` (a slide about one product: its accent on `key` boxes).
- **The footer is on every slide:** `.foot` with the lockup, the deck's name and `.pn`, the page number. The lockup is
  `<product>.svg` on a `product-<key>` slide and `forspring.svg` on every other; on a `dark` slide the same name with
  `-dark`. The doll carries the colour, the wordmark stays ink or paper.
- **Speaker notes** are plain text in one `<aside>`, last in the section, one line per thing, each starting with what it is:
  `Sig:` what to say, `Spørgsmål:` … `Svar:` a likely question and the honest answer, `Kilde:` where a figure comes from,
  `Tid:` how long. In an English deck: `Say:`, `Question:` … `Answer:`, `Source:`, `Time:`. Anyone who can open the deck can
  read them, and an export can carry them: nothing there that the audience must not see.
- **The check exits 1** when text leaves its box, the margin or the slide, or lies on other text; when a file is missing or
  anything outside the deck is asked for; when a font is not loaded; when a table head is not aligned with its column; or
  when the footer is missing or has the wrong lockup. It needs Chromium. Open every picture too: it can't see a poor slide.
- **In the Slides artifact:** the folder is that format; publish the files under `project/` at the same paths. The check
  draws straight `x-connector` lines and the `x-shape` arrows, and names what it can't draw.
- **A slide's type steps** are the `--deck-*` sizes at the top of `slides/deck.css`, 24 to 128 px for a 1920 px canvas. Use
  those, no other size.

## deck.html

- **Placeholders:** `dato`, `tal_1` to `tal_3`, `kilde`, `call_to_action`, `call_to_action_url`, `kontakt`.
- **Open it from a checkout of this repo** (`brand/templates/deck.html`): it links `../../dist/tokens.css` and
  `../../dist/fonts.css` relatively, so the fonts and roles load with nothing from another origin. A copy kept
  elsewhere needs those two files and `fonts/` at the same relative places.
- **A product deck:** set `data-product` on `<html>` to the product's key and paste the paths from
  `brand/<product>/logo.svg` into the two lockups. The doll follows `--mark`, the button `--primary`.
- **Slides are sections.** Copy a `<section class="slide">` to add one of the same kind; keep one idea per
  slide.
- **To PDF:** print from Chromium with margins off and background graphics on. `@page` is 1920 × 1080, one
  slide per page.

## social-1200x630.svg and social-1080x1080.svg

- **Generated, not by hand (D-70):** `shareImage({ headline, domain, product })` from `@forspring/ui/share-image`
  returns this template filled in, the h1 wrapped and sized to fit; SiteSpring renders it per page at build
  time. The steps below are for a one-off by hand.
- **No placeholders:** replace the headline's `<tspan>` lines (one line each; about 33 characters at
  1200 × 630, about 28 at 1080 × 1080) and the domain. The headline is the page's h1 for a share image.
- **A product image:** paste the paths from `brand/<product>/logo.svg` in place of the lockup and set
  `.fill` and `.coil` to the product's light accent. Forspring's doll stays ink (hub D-101).
- **Render to PNG** at the file's own size in a browser, opened from this folder so the fonts in `../../fonts/`
  load, for example with Playwright: `page.goto("file://…/social-1200x630.svg")` then
  `page.screenshot({ path, clip: { x: 0, y: 0, width: 1200, height: 630 } })`.
- **Light theme only:** paper ground, ink text. A share image never switches with the viewer's theme.

## Keeping them true

`test/templates.test.ts` checks every template on each run: every hex colour is a token value, nothing loads
from another origin, no em dashes (here and in marketing.md), the email is at most 600 px wide, every type
size is on a ladder, and the lockups are the generated paths from `brand/<product>/logo.svg`. If the tokens or
the wordmarks change, the test says which template to update. slides/ has its own: `test/slides.test.ts` and, in
Chromium, `test/slides-browser.test.ts`.
