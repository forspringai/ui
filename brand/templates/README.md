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

For decks **from Forspring**: sales, partners, our own meetings (ui D-271). Every one starts here. A customer's own
internal deck is out of scope: it must not carry our logo. From a checkout of this repo, after `pnpm install`:

```sh
pnpm slides new <folder> --title "Tilbud samme dag"    # writes <folder>/project/, one slide per layout
pnpm slides check <folder>                             # a PNG per slide and report.json in <folder>/check
```

`new` writes all a deck needs: `deck.json`, `deck.css` with the token values, `slides/<id>.html`, fonts and logos. Don't
copy the files in slides/ by hand: they lack those. Then keep the slides you need, copy one for a second of its kind,
delete the rest, and make `deck.json` match.

### The layouts

One class on the `<section>`. Every slide but `deck-quote` begins with `.head`: `.eyebrow`, then the heading.

| Class | For | Required | May have | Fits |
|---|---|---|---|---|
| `deck-cover` | The cover, always with `dark` | `h1` | `.lede` | A title of two lines |
| `deck-section` | The start of a part; the last slide | `h1` | `.lede` | A title of two lines |
| `deck-steps` | Steps left, cards right | `.cols` with two `.vstack`; `.step` (`.n`, `.t`, a `p`); `.card` (`.tag`, a `p`) | `.key` on one step | 3 steps; 2 cards, or 3 of one line |
| `deck-flow` | A row of steps | `.flow` with `.step`, an `x-shape` `.arrow` between two | `.key`, `.soon` (not built yet), `.note` | 3 or 4 steps |
| `deck-diagram` | How things connect | `.diagram` (1664 × 560) with `.box`, placed by `left`, `top`, `width`, `height`; `x-connector` `.line` | `.key`, `.ext` (somebody else's system), `.zone`, `.lbl` | About 6 boxes |
| `deck-table` | Facts to compare | `table.facts`, first row `th` | `.num` on a number column's head and cells, `.tight`, `.note` | 4 columns; 6 rows, with `.tight` 10 |
| `deck-roadmap` | Periods in order | `.track` with `.phase` (`.when`, `h3`, a `p`) | `.now` on the period in progress | 2 to 4 periods; they share the width |
| `deck-quote` | A quote | `.quote`, `.by` | | 25 words |

More than fits: make two slides. On the `<section>` too: `alt` (the soft ground, never two in a row), `big` (larger text;
steps and flow with few words) and `product-<key>` (a slide about one product: its accent on `.key`). In place of cards:
`.cols3` for three beside each other, `ul.points` for a list.

### The words

- **At most 30 words of body on a slide, 50 on `deck-table` and `deck-roadmap`.** The heading, the eyebrow, the footer and
  the small labels (`.n`, `.tag`, `.when`) don't count. The rest is for the notes.
- **The state of a period** ends its `.when`, `Januar · i gang`:

  | Danish | English | |
  |---|---|---|
  | færdig | done | |
  | i gang | in progress | with `.now`, one period |
  | næste | next | |
  | senere | later | |

  A `.soon` step says `på vej` (`coming`) the same way.
- **A figure has its source in a `.note`:** `Kilde: udgiver, årstal`. An invented one says so:
  `Kilde: Acme A/S, 2026 (eksempeltal)`, in English `Source: Acme A/S, 2026 (example figures)`.
- **A unit in a `.num` column** stands in the head (`Andel i %`) or on every row, never on some: then the digits line up.
- **The next step is the last slide,** a `deck-section`: the question as `h1`, who does what and when as `.lede`. A slide
  has no button.

  ```html
  <div class="head"><p class="eyebrow">Næste skridt</p><h1>Skal vi begynde i januar?</h1>
  <p class="lede">Vi ringer til jer fredag den 8. januar.</p></div>
  ```
- **Language:** `lang="da"` stands on every `<section>`. An English deck has `lang="en"` on all of them, one English slide
  on that one, and an English quote on a Danish slide on its `<p>`.

### Footer, notes and deck.json

- **The footer** is on every slide: `.foot` with the logo, the deck's name and `.pn`, the page number, which counts by
  itself. The name is typed in each `.foot`. `--title` fills it in on the slides `new` writes, and in `deck.json`; it does
  not write the cover's `h1`. Change the name later: change it in every file.
- **The logo** is `<product>.svg` on a `product-<key>` slide and `forspring.svg` on every other; on a `dark` slide the same
  name with `-dark`.
- **Speaker notes** are plain text in one `<aside>`, last in the section, a line per thing: `Sig:` what to say,
  `Spørgsmål:` … `Svar:` a likely question and the honest answer, `Kilde:` where a figure comes from, `Tid:` how long. In
  English `Say:`, `Question:` … `Answer:`, `Source:`, `Time:`. Anyone who can open the deck can read them.
- **deck.json:** `order` lists the slide ids (a slide's `id` is its file name), `cover` is the first. `sections` has an
  entry per part of the talk, under any key: `description` is what the part says, `start` the id of its first slide. The
  first part starts at the cover.

  ```json
  "s1": { "description": "Hvad vi bygger", "start": "cover" },
  "s2": { "description": "Pris og plan", "start": "table" }
  ```

### The check

- **It exits 1** when text leaves its box, the margin or the slide, or lies on other text; when a file is missing or
  anything outside the deck is asked for; when a font is not loaded; when a table head is not aligned with its column; or
  when the footer is missing or has the wrong logo. It does not count words. It needs Chromium.
- **Open every picture too:** it can't see a poor slide.
- **In the Slides artifact:** the folder is that format; publish the files under `project/` at the same paths. The check
  draws straight `x-connector` lines and the `x-shape` arrows, and names what it can't draw.
- **Type sizes** are the `--deck-*` steps at the top of `deck.css`, 24 to 128 px. Use no other.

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
