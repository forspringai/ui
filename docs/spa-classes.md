# The kit's classes, per control, for a single-page app

For a React (or other client-rendered) app that cannot call the server-side helpers in `src/html.ts`
and draws its own components. It lists, for each control, the markup the kit's CSS expects, the
classes, the states, the sizes, the tokens and the `ui-audit` rules that guard it. Every HTML block
below is what the helper writes today (`button()`, `field()`, `table()`, `dialog()` ...), copied from
its output; only the JSX spelling is the app's (`class` is `className`, `for` is `htmlFor`, `tabindex`
is `tabIndex`, boolean attributes are props). Where a helper's markup is the right answer, the app
should copy it, not invent a variant: the CSS and the audit read these exact class names.

If an app can use `@forspring/ui/react` (`Button`, `Actions`, `Table`, `Dialog`, `Toast` ...) it gets
this markup without writing it. This file is for the app that keeps its own components.

**Release status.** Parts of this file describe code that is not in the 0.109.0 package yet. Each is marked:

| Part | Where it is | Release |
| --- | --- | --- |
| `Menu`, `Tabs` and their classes (sections 7, 10) | PR 186 (branch `kw141/menu-tabs`, D-165) | not in 0.109.0: marked "PR 186" |
| `ActionButton`, `LinkButton`, `asChild` (section 1), `ActionDialog` (section 6) | PR 188 (branch `kw143/react-button-dialog`, D-169, D-170) | not in 0.109.0: marked "PR 188" |
| `multiCombobox()` (section 4) | in `main` (D-154) | in main; check the released version before relying on it |
| `.large`, `.link`, `.selected` ghost, `.mono`, the `table()` frame's aria label | branch `kw149/kit-button-classes` (D-172), not merged, no PR number yet | **coming in the next release, 0.110.0**: marked "0.110.0" |

The classes (`.menu-panel`, `.tab-list` ...) and the React components of one PR ship together; an app that
only copies classes by hand needs the PR's CSS too.

## 0. Setup, and the three things that decide whether a class works

Load three style sheets, in this order: `@forspring/ui/tokens.css`, `@forspring/ui/fonts.css`,
`@forspring/ui/components.css`. The kit's rules sit in two cascade layers (`forspring.base`,
`forspring.components`), so an app's own unlayered rule wins without `!important`.

1. **A bare element is already styled.** `button`, `input`, `select`, `textarea`, `label`, `table`,
   `th`, `td`, `h1`-`h3`, `p`, `a`, `fieldset` and `legend` take the kit's look with no class. A
   `<button>` with no class is the primary button; a `<input>` with no class is a 44 px field. So the
   first conversion step is often to *remove* the app's own classes, not to add the kit's.
2. **Never put `data-kit` on the app's root.** `data-kit` switches the bare-element rules *off* for
   everything inside it (it is for a region frame that has its own look). Inside `[data-kit]` only an
   element in a `data-forspring-ui` island keeps them. An app that wants the kit's look has neither.
3. **A classed element keeps the kit's colours and type but not its box**, unless the class is one of
   the kit's own. A button with the app's own `class="btn"` gets no 44 px height or padding from the
   kit (it gets radius, colour and type); one with `class="ghost"` gets all of it. So: the kit's
   class names, spelled exactly, or no class. A shadcn-style `buttonVariants()` string
   (`inline-flex h-9 px-4 ...`) that adds its own height and padding is what `control-height` and
   `control-padding` report.

Geometry the audit holds to (tokens, never literals):

| Token | Value | Use |
| --- | --- | --- |
| `--control-height` | 44 px | every default button, input, select |
| `--control-height-small` | 32 px | `.small` button, `input.small`, `select.small`, `.chip` |
| `--control-touch` | 44 px | the tap area under 560 px or on a coarse pointer |
| `--radius-control` | 3 px | every control: button, input, select, textarea, `.chip` |
| `--radius-card` | 6 px | `.card`, `.table-wrap`, `.notice`, `.toast` |
| `--radius-panel` | 10 px | `.dialog` |
| `--rhythm-stack` / `--rhythm-field` / `--rhythm-help` / `--rhythm-actions` | 16 / 8 / 4 / 8 px | between fields / label to control / control to hint / between buttons |
| `--rhythm-flow` / `--rhythm-section` | 24 / 48 px | between a page's blocks / between its sections |

Colours come only from roles: `--primary`, `--primary-foreground`, `--foreground`,
`--muted-foreground`, `--muted`, `--card`, `--border`, `--input`, `--ring`, `--danger`, `--success`,
`--warning`. A hex, `rgb()` or `hsl()` in the app's own CSS for a kit control is a dark-mode bug
(`forspring-ui-check` reads an app's CSS for it).

**The `.fs-ui` wrapper and the top layer** (decision of lead-ui, 11 Dec). The console scopes the kit's CSS
to a `.fs-ui` wrapper around the app's root, so the kit's rules reach only what is inside it. What that
means for an overlay:

| Part | Where it renders | What to do |
| --- | --- | --- |
| native `<dialog>` opened with `showModal()` (`ActionDialog`, section 6) | the top layer, as a child of the wrapper | nothing: no portal; it stays inside `.fs-ui`, so the kit's rules still match |
| native `popover` (the `Menu` panel, `tooltip()`) | the top layer, inside the wrapper | nothing: no portal |
| a Radix portal (`Dialog.Portal`, `DropdownMenu.Portal`, `Popover.Portal`, `Tooltip.Portal`, `Select`'s content) | by default `document.body`, **outside** `.fs-ui`: the kit's CSS does not reach it | point its `container` prop at the wrapper element (`<Dialog.Portal container={wrapperEl}>`) |

The top layer is not clipped by a table's scroll frame or a card's `overflow`, and it is not tied to
the DOM parent's stacking, so a native part needs no portal for that either. A Radix part left on
`document.body` is drawn without the kit's look, because the wrapper's rules do not match it.

Every control gets the same focus ring from the kit (`:focus-visible`: a 2 px outline in `--ring`, 2 px
out). Do not set `outline: none` on a kit control; do not draw a second ring with `box-shadow`.

## 1. Button

```jsx
<button type="submit">Save</button>                        {/* primary: no class */}
<button className="ghost" type="button">Cancel</button>    {/* the outline / secondary button */}
<button className="danger" type="button">Delete site</button>
<button className="success" type="button">Approve</button>
<button className="warning" type="button">Review</button>
<button className="critical" type="button">Stop all</button>
<button className="ghost small" type="button">Edit</button>
<button className="ghost small icon-only" type="button" aria-label="Close">
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
       strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
  </svg>
</button>
<a className="button ghost" href="/sites/bakery">Open</a>   {/* a link drawn as a button */}
```

What the helper emits (`button({ label, variant, small })`): `<button type="submit">Save</button>`,
`<button class="ghost" type="submit">`, `<button class="ghost small icon-only" type="submit" aria-label="Close">`,
`<a class="button ghost" href="/x">`. Note `type="submit"` is the helper's default: in an SPA write
`type="button"` for anything that is not the form's submit.

**Which variant is the secondary / outline button?** `ghost`. The kit has no `secondary`, `outline`
or `default` class. `ghost` is the one outline button: transparent fill, 1 px `--input` border, ink text,
border to `--foreground` on hover. Use it for Cancel, a second step, an action in a list or table row,
and a toolbar button. A shadcn `variant="secondary"` (a filled grey) has no counterpart: map it to
`ghost`. A shadcn `outline` maps to `ghost`. A shadcn `ghost` (no border at rest) maps to `bare`
(below), not to the kit's `ghost`, which is bordered.

| Class | Look | Use |
| --- | --- | --- |
| none | filled `--primary` | the one primary action of a view; one per row of actions |
| `ghost` | outline, transparent | cancel, secondary, row and toolbar actions |
| `danger` | red outline, red text, tinted on hover | what loses something (delete). Never the loudest thing on the page |
| `critical` | filled `--danger` | the tone of a critical notice's action; not the delete button |
| `success`, `warning` | filled in the tone | the action of a success or warning notice |
| `small` | 32 px | rows, tables, toolbars; combine: `ghost small`, `danger small` |
| `icon-only` | a square of the control's height | an icon and nothing else; needs `aria-label`. `ghost small icon-only` is 32 x 32 |
| `bare` | no border, no fill at rest, a wash on hover | a bare icon control (menu, close): `ghost small icon-only bare` |
| `row-menu` | `bare` look for a row's "..." | `ghost small icon-only row-menu`, see Table |
| `wide` | `width: 100%` | a sign-in or a phone form's submit |

**Coming in 0.110.0 (branch `kw149`, D-172; not in 0.109.0)**: three more classes, on a `button` or an
`a.button`:

| Class | Look | Use |
| --- | --- | --- |
| `large` | 48 px (`--control-height-large`), 16 px type, the variant's colours unchanged | a page's one main call to action. Above the 44 px touch floor, so a phone does not shrink it |
| `link` | a real button (or `a.button`) that reads as an inline link: link colour, underlined, no box; 24 px drawn, 44 px tap on a phone | an action inside running text ("Resend code"); never the main action |
| `selected` | on a `ghost`: muted fill, `--foreground` border, a 2 px inset rule along the foot | the chosen one of a set |

```jsx
<button className="large" type="submit">Create site</button>
<button className="link" type="button">Resend code</button>
<button className="ghost" type="button" aria-pressed="true">Grid</button>     {/* a toggle */}
<a className="button ghost" href="/sites" aria-current="true">Sites</a>       {/* a view or a page */}
<button className="ghost selected" type="button">Grid</button>                {/* neither attribute available */}
```

Set the state on the element (`aria-pressed="true"` for a toggle, `aria-current="true"` for a view or
a page, `.selected` for markup that has neither); never restyle it. Before 0.110.0 the kit has no
link-style button: a text link is a plain `<a>`, and a button that must look like one is an `<a>` with
an `href` or a `ghost small` button. Do not restyle a `<button>` to look like a link; the kit's
`button` rule gives it a border and a fill that the app would fight.

**React components (PR 188, D-169; not in 0.109.0)**: `ActionButton` and `LinkButton` from
`@forspring/ui/react` draw the markup above with handlers, a `ref`, `className` (after the kit's
classes) and `data-*` / `aria-*` passed on. `<ActionButton variant="primary" | "ghost" | "secondary" |
"danger" | "success" | "warning" | "critical" size="default" | "small" type="button" | "submit" |
"reset" busy disabled iconOnly aria-label>`:

- `type` is `"button"` unless given; `secondary` is the kit's `ghost` (the only quiet bordered look);
  `iconOnly` needs an `aria-label`.
- `busy` sets `aria-busy`, draws the spinner and ignores a press; the button stays focusable.
- `<LinkButton href>` is the same for navigation: an `<a class="button">`.
- `asChild` (both): the one child is the button, with no element of ours around it (Radix Slot's way):
  `<LinkButton asChild variant="ghost"><Link to="/sites">Åbn</Link></LinkButton>` draws the router's own
  `<a>` with `class="button ghost"` and keeps its href and navigation. The child takes the kit's
  classes, then `className`, then its own; its own props win; an `on*` handler runs the child's first,
  then ours unless the child prevented the default; both refs get the element. A `<button>` child keeps
  `button()`'s markup (no `button` class, `type="button"` unless given); anything else takes
  `class="button ..."`, and `disabled` on it is `aria-disabled="true"` with the press stopped (the link
  does not navigate). `busy` puts the spinner inside the child, before its words.
- The old `Button` (button()'s markup, no handlers) stays.

**States**

- *Disabled*: `<button disabled>` and `<a className="button" aria-disabled="true">` are both drawn at
  55 % opacity with `cursor: not-allowed`. The kit's guidance is not to use it: a disabled button
  cannot be focused and says nothing about why (docs/usage.md section 4). Keep the button live and let
  the submit say what is missing. If the app must, `disabled` is what the CSS draws.
- *Busy*: the kit does not disable a busy button; it keeps it focusable and marks it `aria-busy`.
  Markup (`button({ label, progress: { lang, state: 'working' } })`):

  ```jsx
  <span className="button-progress">
    <button type="submit" aria-busy="true" data-state="working">
      <span className="spinner" aria-hidden="true" />Working…
    </button>
    <span className="visually-hidden" role="status">{announcement}</span>
  </span>
  ```

  An SPA does what the kit's `buttonScript()` does itself: while busy, set `aria-busy="true"`, swap the
  label for `<span class="spinner" aria-hidden="true"></span>` plus the working word, ignore a second
  press (`onClick` returns early, do not set `disabled`), and write the announcement into the
  `role="status"` span once. After success the helper draws a check icon and the "Done" word for two
  seconds. `.spinner` stops under reduced motion.
- *Hover, active, focus*: from the CSS; nothing to write.
- *Invalid*: n/a for a button; an invalid form says so in the field (section 2) and the error summary
  (section 11).

**Sizes**: default 44 px (`min-height: var(--control-height)`, padding 12 / 20 px), `.small` 32 px
(padding 4 / 12 px, 13 px type). On a phone (560 px and under) or a coarse pointer a small button
keeps its 32 px box and takes a 44 x 44 px tap area through an invisible `::after`; the kit does that
for its own classes only. Do not give a kit button a `height`, `min-height`, `padding` or `font-size`.

**Rows of buttons**: put them in `<div className="actions">` (primary first, secondary after, the
destructive one in `<div className="actions-end">` at the far end). That gives the 8 px gap, one
height, wrapping only when there is no room. `actions({ primary, secondary, destructive })`:

```jsx
<div className="actions">
  <button type="submit">Save</button>
  <button className="ghost" type="button">Cancel</button>
  <div className="actions-end"><button className="danger" type="button">Delete</button></div>
</div>
```

**Tokens**: `--control-height`, `--control-height-small`, `--radius-control`, `--primary`,
`--primary-foreground`, `--input`, `--danger`, `--success`, `--warning`, `--space-*`, `--rhythm-actions`,
`--motion-duration-fast`.

**Audit rules**: `control-radius` (a button's corner is `var(--radius-control)`, same as its siblings
in one `.card`, `.panel`, `dialog` or `main`), `control-height` (44 px, or 32 px for `.small`),
`control-padding` (a one-line control's padding follows its text), `hit-area` (44 x 44 px tap at 560 px
and under: ui's own classes do it, an app's own classed button needs `min-height` and `min-width` of
`var(--control-touch)`), `row-action-size` (use `.small` in table and list rows), `row-action-centre`
(an action in a header band has equal space above and below), `button-gap` (8 px between a row's
buttons: one `.actions` group), `looks-like-control` (a non-control with a border and the button's
radius is an error: a label is a `.tag`, an org mark is `orgBadge()`), `kit-class` (review: a kit class
on an element outside the kit's island). A bar's buttons are all bordered or all borderless
(`bar-one-look`): `bare` for a bar item.

## 2. Field: label, input, hint, error

```jsx
<div className="field">
  <label htmlFor="name">Name <span className="field-mark">(required)</span></label>
  <input id="name" name="name" type="text" required aria-describedby="name-hint" />
  <p className="hint" id="name-hint">As on the invoice</p>
</div>

<div className="field">
  <label htmlFor="email">Email</label>
  <input id="email" name="email" type="email" aria-invalid="true" aria-describedby="email-error" />
  <p className="field-error" id="email-error">Enter an email address</p>
</div>

<div className="field">
  <label htmlFor="note">Note <span className="field-mark">(optional)</span></label>
  <textarea id="note" name="note" />
</div>

<div className="field">
  <label htmlFor="role">Role</label>
  <select id="role" name="role">
    <option value="a">Admin</option>
    <option value="m" selected>Member</option>   {/* React: defaultValue / value on <select> */}
  </select>
</div>
```

That is what `field({ label, name, hint, error, required, lang })` writes (`<div class="field"><label for>`,
`<input id name required aria-describedby type>`, `<p class="hint" id="{id}-hint">`, `<p class="field-error"
id="{id}-error">`). The input has **no class**: its look comes from the bare element. Only the small
variant takes one: `<input className="small">`, `<select className="small">`, 32 px, for a toolbar.

Rules the markup carries:

- The label is above the control, in the DOM and on screen; `for`/`id` are paired. Placeholder is never
  the label.
- `.field` is a one-column grid. `.hint` and `.field-error` sit under the control at `--rhythm-help`;
  the label to control step is `--rhythm-field` (8 px). Use `.field`, not `margin` of the app's own.
- Required or optional goes in the label as `<span class="field-mark">(required)</span>`: quiet, but
  in the accessible name. Mark whichever is rarer in the form, never both.
- A label with a tooltip beside it is `<div class="field-head"><label/>{tooltip}</div>`.
- A form that is not a bare `<form>` gets the kit's rhythm from `className="form"` (a grid, 16 px
  apart, 30 rem wide) or `className="stack"`. The actions row goes last, one `--rhythm-stack` under
  the last field.

**States**

- *Invalid*: `aria-invalid="true"` on the control turns its border `--danger`; the message is a
  `.field-error` with an id, and the control's `aria-describedby` names it (and the hint's id, if both:
  `"email-hint email-error"`). The error says what to do, not "Invalid". After a failed submit also
  draw the error summary (section 11), which links to each field's id.
- *Disabled*: `disabled` on the control draws the muted fill, muted text, `--border` edge and a
  not-allowed cursor. Same caveat as buttons: say why in words.
- *Read-only*: no kit class; keep it a field, `readOnly`.
- *Focus*: the kit's ring; the border does not change colour.
- *Busy*: no field state; a submit's busy state is the button's.

**Sizes**: 44 px (`min-height`, 12 px padding, 1 px `--input` border, 3 px radius); `.small` 32 px; a
textarea's minimum height is two `--space-16`; `type="file"` keeps the 44 px box with a small ghost
"choose file" button inside.

**Tokens**: `--control-height`, `--radius-control`, `--input`, `--card` (fill), `--foreground`,
`--danger`, `--muted` and `--muted-foreground` (disabled, hint), `--text-content-body`,
`--rhythm-field`, `--rhythm-help`, `--rhythm-stack`.

**Audit rules**: `field-shape` (warning: height, corner, border, type and inline padding of every
input, select and textarea: draw one with `.field` or the bare element, not by hand), `form-rhythm`
(error: stacked fields `--rhythm-stack` apart, the last field one step from the actions, a label
`--rhythm-field` above its control and nearer it than the field above, the controls of one column on one
left edge), `control-radius`, `control-height`, `control-padding`, `label-in-name`, `contrast`.
`form-rhythm` measures boxes, so an app's own `gap` passes if it gets the numbers right; the way to get
them right is `.form` or `.stack` on the form and `.field` on each field.

## 3. Checkbox, radio, switch

There is no helper for a lone checkbox or radio. The CSS is the base layer's, and it is small:

```jsx
<label className="check">
  <input type="checkbox" name="emails" /> Email me about invoices
</label>

<fieldset>
  <legend>Billing period</legend>
  <label><input type="radio" name="period" value="m" defaultChecked /> Monthly</label>
  <label><input type="radio" name="period" value="y" /> Yearly</label>
</fieldset>
```

- `input[type=checkbox]` and `[type=radio]` are 18 x 18 px, `margin: 0`, `accent-color: var(--primary)`,
  no min-height. The 18 px is square on purpose (`check-shape`).
- `label.check` is the CSS's own one-line row (inline-flex, the label 8 px from the box, `--space-6`
  high); no kit helper writes it today, but the class is in `components.css` and is the one to use.
  Inside a `fieldset`, a bare `<label>` already gets the same row (inline-flex, centred, 8 px gap), and
  the fieldset lays its labels out as a wrapping row with 12 / 20 px gaps. `legend` is bold, 8 px above
  the group.
- A checkbox's label is a `<label>` wrapping or paired with it (`htmlFor`), never a `div` with a click
  handler. The box must be an `<input>`; a drawn box (a `div` with a border and a tick) is what
  `check-shape` reports.
- Choice among two to four short options that should look like a segmented bar:
  `segmented({ name, legend, options, value })`:

  ```jsx
  <fieldset className="segmented">
    <legend className="segmented-legend">Who approves</legend>
    <div className="segmented-options">
      <input className="segmented-input" type="radio" id="who-a" name="who" value="a" defaultChecked />
      <label htmlFor="who-a">Me</label>
      <input className="segmented-input" type="radio" id="who-b" name="who" value="b" />
      <label htmlFor="who-b">Team</label>
    </div>
  </fieldset>
  ```

  Real radios, each segment the control's 44 px; the chosen one is filled with the ink. More than four
  choices is a `select`.
- **Switch** (`switchButton({ checked, label, on, off })`): a button, not a checkbox:

  ```jsx
  <button type="button" className="switch" role="switch" aria-checked={on} aria-label="Email alerts"
          onClick={() => setOn(!on)}>
    <span className="track" aria-hidden="true" />
    <span className="state" aria-hidden="true">{on ? 'On' : 'Off'}</span>
  </button>
  ```

  The track and the knob are CSS (`.switch .track`, `::after`), moved by `aria-checked`; the state
  word is visible and hidden from a screen reader because `aria-label` names what it turns on.
  `type="submit"` in the helper because the kit's switch posts a form; an SPA uses `type="button"` and
  a handler. The track is 40 x 24 px, the row `--space-6` high; the hit area on a phone is 44 px.

States: `disabled` draws the input muted (checkbox and radio use the browser's own disabled look, in
the primary accent colour); `aria-invalid` on a radio group's fieldset is the app's to word in a
`.field-error` under it; there is no busy state; the focus ring is the kit's.

**Tokens**: `--primary` (accent, `.switch` on), `--input` (switch off), `--muted-foreground`,
`--space-*`, `--shadow-raised`. **Audit rules**: `check-shape` (a checkbox or radio is square, 0.8 to
1.25 aspect), `hit-area` (does **not** read a bare checkbox or radio yet; give the label the room: the
`label` is the tap target), `control-height` (a switch is not a 44 px control; it is left out),
`label-in-name`.

## 4. Select (native)

The kit's select is the native `<select>` with the browser's picker. Markup as in section 2 inside a
`.field`; standalone it is `<select className="small">` in a toolbar. The kit draws its own chevron
(two gradients, no image) and sets `appearance: none`, so keyboard, the phone's picker and the option
list in the system's theme all stay native. There is no single-choice searchable
combobox and no "command" palette (see Gaps).

**Several choices from a searched list: `multiCombobox()`** (in `main`, D-154; see docs/usage.md). The
person types to filter, picks with Enter or a tap, and each pick is a chip in the field with its own
remove button (`.mc-chip-remove`); Backspace in the empty field takes the last one off. Options are
`{ value, label, hint?, disabled? }`, `selected` the chosen values, `max` caps them (the rest are
drawn disabled with the reason). The form gets one hidden input `name=value` per chosen value, in
order of choice. A blank label is drawn as the value and marked `mc-option-unnamed`: fix the data.
It is server markup plus **`multiComboboxScript()`** (**`MULTI_COMBOBOX_SCRIPT`**, once per page); an
SPA copies the helper's output for the markup and either loads the script (it listens on the document,
so markup React draws later works) or keeps the chosen set in state. One choice among a few is
`segmented()` (section 3), one among many the native `select`.

States: `aria-invalid="true"` danger border; `disabled` muted; `multiple` or `size > 1` draws a list
box (no chevron). Sizes: 44 px, `.small` 32 px. Tokens: `--control-height`, `--control-height-small`,
`--radius-control`, `--input`, `--muted-foreground` (chevron). Audit rules: as the field: `field-shape`,
`control-height`, `control-radius`.

## 5. Table

There is no `.table` class. A table is `table-wrap` (the scrolling frame) around a bare `<table>`,
and the bare `table`, `th` and `td` rules do the rest. `table()` writes:

```jsx
<div className="table-wrap" role="region" aria-label="Sites" tabIndex={0}>
  <table>
    <thead>
      <tr>
        <th scope="col" aria-sort="ascending">
          <a className="sort" href="?s=name">Name<span className="sort-dir" aria-hidden="true">↑</span></a>
        </th>
        <th scope="col" className="num">Uptime</th>
        <th scope="col"><span className="visually-hidden">Actions</span></th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Bakery</td>
        <td className="num">99.9 %</td>
        <td>
          <button className="ghost small icon-only row-menu" type="button" aria-label="More about Bakery">
            {/* icon more-horizontal */}
          </button>
        </td>
      </tr>
    </tbody>
  </table>
</div>
```

- The frame is a labelled `region` with `tabindex="0"`: a table wider than the page scrolls inside it
  and a keyboard can reach it. All three attributes are needed together. From 0.110.0 (branch `kw149`,
  D-172) `table({ label })` writes them and `label` is required; written by hand the frame is
  `<div class="table-wrap" role="region" aria-label="..." tabindex="0">`, as above.
- **`.mono`** (0.110.0, D-172): `className="mono"` on a `td` (or `Column.mono` in the helper) sets the
  cell in the mono face with even figures and the cell's own size: ids, hashes, amounts. Edge shadows show there is more. Radius `--radius-card`, 1 px
  `--border`.
- `th` is the muted-fill 13 px label, `scope="col"`; `td` has 12 / 16 px padding and a 1 px bottom rule.
  `className="num"` right-aligns a numeric column (on its `th` and every `td`); `className="phone-hide"`
  hides a column at phone width.
- A sortable column's header is `<th aria-sort><a class="sort">`; the arrow is in a `.sort-dir` and
  hidden from a screen reader because `aria-sort` says it. The server (or the SPA's state) sorts.
- `caption` is inside the `<table>` (`<caption>`), styled by `.table-wrap caption`.
- A table with search, filters, order and paging around it is `<div className="data-table">` with
  `.table-controls` (a `form.table-search` and `nav.table-filters` of `a.chip`) above and
  `.table-foot` (`.table-order`, `.pagination`) below. An SPA that wants those draws the same classes;
  see `table({ controls })` and `pagination()` in `src/html.ts` for the markup.
- Empty or loading: `<div className="data-state empty"><p className="data-state-title">No sites</p>
  <p className="data-state-text">Add one.</p></div>`; loading is `data-state loading` with
  `role="status"` and three `<span className="skeleton">`; failed is `data-state failed` with
  `role="alert"`. Replace the table with it; never draw an empty frame. (`state({ kind, title })`.)
- Rows a person ticks (`selectable`): the table and a `.table-select-bar` sit in one
  `<form className="table-select">`; each row's first cell is `<td className="select"><input
  type="checkbox" name value aria-label="Select Bakery"></td>`, the header cell
  `<th className="select"><span className="visually-hidden">Select</span></th>`; the bar is
  `<div className="table-select-bar" role="group" aria-label="Selection"><p className="table-select-count"
  aria-hidden="true">2 selected</p><span className="visually-hidden" role="status">…</span>
  <span className="table-select-actions">{buttons}</span></div>`. The kit's `tableSelectScript()`
  adds drag-to-select and the live count; an SPA keeps the count in state and writes it to both.

**Row verbs.** A row's actions are small buttons, never bordered default ones, and the row's height is
its text's, not the button's:

- One or two verbs: `<div className="actions">` in the last cell with `ghost small` buttons or
  `a.button.ghost.small`. A row's verb names what it does and to what: "Open", "Approve", "Mark done",
  `aria-label="Open Bakery"` if the visible word alone is ambiguous; three rows of "Open" are told apart
  by `aria-describedby` (the row's title id, `describedBy` in `button()`).
- Three or more, or a rare one: fold them behind the "...": `ghost small icon-only row-menu` with
  `aria-label="More about Bakery"`. `row-menu` has no border or fill at rest at any width (the dots are
  the control), a `--muted` wash on hover, a 32 px box, a 44 px tap area on touch, and is pulled outward
  by `--space-2` so the dots line up with the row's text inset. **The class styles the trigger only.
  The menu it opens is `Menu` (PR 186, section 7).**
- A destructive row verb is `danger small`, behind a confirm (section 6), not in the row's first
  position.
- `td` buttons never wrap (`white-space: nowrap`), and `td .actions` does not wrap.

States: `tr:target td` is muted (a row a link pointed at); `.table-wrap:focus-visible` shows the
ring; no selected-row fill (the checkbox says it); no hover row fill. Sizes: `th` and `td` padding is
`--space-3` / `--space-4`; there is no compact variant.

**Tokens**: `--card`, `--border`, `--muted`, `--muted-foreground`, `--radius-card`, `--space-3`,
`--space-4`, `--text-chrome-meta`.
**Audit rules**: `row-action-size` (a row's action is the small button, centred on the row's first text
line or the middle of its text; the row's height comes from its content), `row-action-centre`,
`button-gap` (a row's buttons 8 px apart), `orphan-glyph` (a link and its arrow on one line:
`white-space: nowrap` on that cell), `hit-area`, `control-radius`, `control-height` (the small row
buttons are 32 px), `line-clip` (nothing cut unless meant), `measure`, `ai-slop` (reads `th` and `td`).

## 6. Dialog

The kit's dialog is a native `<dialog>`. `dialog({ id, title, body, close, actions })`:

```jsx
<dialog className="dialog" id="del" role="alertdialog" aria-labelledby="del-title" aria-describedby="del-body"
        ref={ref} onClose={onClose}>
  <h2 className="dialog-title" id="del-title">Delete site?</h2>
  <div className="dialog-body" id="del-body"><p>This removes it.</p></div>
  <div className="dialog-actions">
    <button type="button" className="ghost" autoFocus onClick={() => ref.current?.close()}>Keep</button>
    <button type="button" className="danger" onClick={doDelete}>Delete</button>
  </div>
</dialog>
```

(The helper closes the dialog with a `<form method="dialog" id="del-close">` and a `form="del-close"`
button; in React `ref.current.close()` does the same and is simpler. Both are native.)

- Header / body / footer: `.dialog-title` (an `h2`), `.dialog-body`, `.dialog-actions`. There is no
  `.dialog-header` and no close "x" in the confirm dialog; the safe action is the close. A bottom
  sheet that has an x is `sheet()` (`dialog.sheet` with `.sheet-header`, `.sheet-title`, `.sheet-body`,
  `.sheet-footer`), for a filter on a phone.
- The footer order is **safe action first** (ghost, `autofocus`), then the others, right-aligned,
  wrapping to two rows on a narrow screen rather than shrinking. The dialog is 32 rem wide, panel
  radius, 28 px (`--space-7`) padding, `--shadow-overlay`, the page behind dimmed by `::backdrop`.
- With a form in the dialog: `<form className="dialog-form" method="post">` around body and actions;
  until a typed-name pattern matches, the `.danger` button in `.dialog-actions` looks unavailable
  (`.dialog-form:has(:invalid)`) but stays live, so pressing it makes the browser say what is missing.
  A destructive confirm is `confirmDestructive({ ... })`: the thing named in the title, what is lost,
  "It can't be undone.", the name to type.
- `role="alertdialog"` with `aria-describedby` the body is for a choice that needs an answer (a
  destructive confirm); an ordinary dialog has `aria-labelledby` only.

**`ActionDialog` (PR 188, D-170; not in 0.109.0)** is the above as a controlled React component from
`@forspring/ui/react`, with no page script: the markup, the safe-action-first footer and the rules
below are done for you.

```jsx
<ActionDialog open={open} onOpenChange={setOpen} lang="da" destructive
              title="Slet tabellen?" description="Rækkerne forsvinder."
              confirmLabel="Slet tabellen" onConfirm={doDelete} busy={deleting}>
  <p>Det kan ikke fortrydes.</p>
</ActionDialog>
```

- `open` opens it as a modal (`showModal()`: inert page, focus trap, backdrop). The safe action is first
  and focused, the confirm after it. Escape and the safe action call `onOpenChange(false)`; the parent
  sets `open`. A press on the backdrop does not close it.
- `onConfirm` is called on the confirm and the dialog stays as `open` says: close it there, after the
  work (`busy` meanwhile: `aria-busy`, spinner, a press does nothing) or at once. `confirmLabel` is
  required with `onConfirm` and says what it does ("Slet tabellen"); the kit has no generic "Confirm".
- The safe action is "Behold" / "Keep" when `destructive`, else "Luk" / "Close" (`lang`, `da` or `en`),
  unless `cancelLabel` says better. `dialogWords(lang)` (`@forspring/ui/html`) returns the two words.
- `destructive`: the confirm is the `danger` button and the dialog `role="alertdialog"` described by its
  body. `description` is a sentence under the title and the dialog's description. A plain-text body is a
  paragraph. `id`, `className` (after `dialog`) and `data-*` go on the `<dialog>`.
- On close focus goes back to the element that opened it and the forms inside are reset.

The portal note (section 0) applies: this is a native `<dialog>`, so it needs no portal and stays
inside `.fs-ui`.

**What the kit's script does, and what an SPA does itself** (for an app that draws its own dialog
instead of `ActionDialog`). `dialogScript()` (the `DIALOG_SCRIPT`
text) does four things, and only because the kit's trigger is a link: on a click on
`[data-dialog-open="id"]` it calls `showModal()` on that dialog; on close it resets the dialog's forms;
it returns focus to the trigger; it leaves a modified click (a new tab) to the link. It listens on the
document, so a dialog React draws later works. In an SPA you may load the same script and render
`<a className="button danger small" href="/del" data-dialog-open="del">` (the helper's trigger), or do
it yourself:

1. Render the `<dialog>` with **no `open` attribute** and open it with `ref.current.showModal()`. The
   `open` attribute is a *non-modal* dialog: no backdrop, no inert page, no focus trap, no Escape.
2. Listen to the `close` event (not only your own buttons), because Escape closes a modal dialog
   natively; set your state from it.
3. On close, put focus back on the trigger (`triggerRef.current?.focus()`) and reset the form
   (`form.reset()` or reset your state), so a half-typed name is gone next time.
4. Do not close on a backdrop click: a destructive choice is left by a button or Escape, never by a
   stray click (this is the kit's rule).
5. Keep the safe action first, with `autoFocus`, so `showModal()` puts focus there.
6. If the dialog must work without script, that is the kit's `page: { closeHref }` fallback; an SPA has
   no no-script mode, so skip it.

The native `<dialog>` gives the focus trap, inertness, Escape and `::backdrop`. A `div role="dialog"`
with a hand-made overlay gives none of it; the kit's CSS has no class for that.

**States**: *busy*: the dialog's submit is a `.button-progress` button (section 1); *invalid*: fields
inside are sections 2's; *disabled*: none (see the typed-name rule). **Sizes**: 32 rem wide, at most
the window less 2 x `--space-4`; the buttons are the default 44 px. **Tokens**: `--card`,
`--card-foreground`, `--border`, `--radius-panel`, `--shadow-overlay`, `--space-7`, `--space-6`,
`--space-2`. **Audit rules**: `control-radius` and `control-height` for the buttons and fields inside
(the nearest `dialog` is the container), `hit-area`, `kit-class` and the platform checks: an element
inside the kit's dialog that is not the kit's is an *error* (`looks-like-control`, `one-sided-border`),
elsewhere a warning; `menu-row-inset`; `ai-slop` on the title and body.

## 7. Menu and popover (an anchored menu)

**The kit has an anchored menu from PR 186 (branch `kw141/menu-tabs`, D-165; not in 0.109.0).** Before
that release the kit had only these, and they are still not an app's general menu:

- `row-menu` and `bare` style a *trigger* button; they draw no panel.
- `details.switcher` / `details.bar-menu` (the bar's org, product and user menus) and
  `details.menu-context` are the bar's and the shell's own menus. They are `<details><summary>` with a
  `.bar-panel`, are scoped to `.bar-inner`. The docs say: a menu is the bar's or the shell's, or `Menu`
  below, never a panel positioned by hand (docs/usage.md, "Overlays").
- `tooltip()` is a native `popover="auto"` (`.tooltip-wrap` > `button.tooltip-trigger[popovertarget]` +
  `span.tooltip[popover][role="tooltip"]`): a short text beside a label. It is an explanation, not a
  menu: no focusable items, no arrow-key navigation.

**`Menu`** (`@forspring/ui/react`, PR 186) is a button's list of actions: a row's "...", a toolbar's
"Eksporter", a user menu of the app's own. It is controlled: keep `open` in state, set it from
`onOpenChange`; `onSelect(value)` is called when an item is chosen and the menu then closes.

```jsx
<Menu open={open} onOpenChange={setOpen} onSelect={(v) => act(v, row)}>
  <MenuTrigger className="ghost small icon-only row-menu" aria-label="More about Bakery">
    {/* icon more-horizontal */}
  </MenuTrigger>
  <MenuItem value="open" href="/sites/bakery">Open</MenuItem>
  <MenuItem value="rename">Rename</MenuItem>
  <MenuSeparator />
  <MenuItem value="delete" destructive>Delete</MenuItem>
</Menu>
```

One `MenuTrigger`, then `MenuItem`s and `MenuSeparator`s, all direct children of `Menu`.

| Part | Draws | Props |
| --- | --- | --- |
| `Menu` | `div.menu-panel[role="menu"][popover="manual"]` after the trigger | `open`, `onOpenChange`, `onSelect`, `className` (after `menu-panel`) |
| `MenuTrigger` | a real `<button type="button">`, class `ghost` unless `className` is given; `aria-haspopup="menu"`, `aria-expanded`, `aria-controls` | any button prop except `type` |
| `MenuItem` | `button.menu-item[role="menuitem"][tabindex="-1"]`; with `href`, an `a.menu-item` | `value` (what `onSelect` gets), `href`, `destructive` (adds `menu-item-danger`), `disabled` (`aria-disabled`, reachable with the arrows, does nothing) |
| `MenuSeparator` | `div.menu-separator[role="separator"]` | none |

- Keys: opening focuses the first item (ArrowUp on the trigger: the last); ArrowUp and ArrowDown move
  and wrap, Home and End go to the ends, a letter goes to the next item that starts with it. Escape and
  a choice put focus back on the trigger; Tab closes and moves on; a press outside closes.
- The panel is a `popover="manual"` in the top layer: a table's scroll frame or a card's `overflow`
  never cuts it. The component places it under the trigger and flips it above when there is no room
  (CSS anchor positioning is not used). It needs **no portal** and stays inside `.fs-ui` (section 0).
- Put the destructive item last, after a separator. Leave an item out rather than show it `disabled`;
  if shown, say why in its words. A `MenuItem` with `href` always closes the menu; a client router
  prevents the link's default to route the page itself.
- For an app that draws its own menu, the classes are the kit's: `.menu-panel`, `.menu-item`,
  `.menu-item-danger`, `.menu-separator`. Do not give the panel a look of its own.

**Radix `DropdownMenu` / `Popover` instead:** keep their markup, put the kit's classes on the parts, and
point the `Portal`'s `container` at the `.fs-ui` wrapper (section 0).

Audit rules that read it: `popover-anchor` (an open popover within the anchor gap of its trigger,
across its inline span, inside the window), `menu-row-inset` (error: a menu's rows take the panel's
padding and none of their own, so their hover surfaces line up), `radius-consistency` (a menu takes a
`--radius-*` token, never a literal), `surface-distinct`, `control-radius` on its buttons.

## 8. Card and section

```jsx
<div className="card">
  <h2>Title</h2>
  <p>Text</p>
</div>
```

`card(body)` writes `<div class="card">`. It is the surface: `--card` fill, 1 px `--border`,
`--radius-card` (6 px), `--space-7` padding. A pane is a card; do not draw a second border or a
shadow inside it. A heading in a card is a bare `h2` or `h3` (the base layer styles it; `.card h1` is
sized down). Several cards that each lead somewhere sit in `<div className="cards">`, a grid of
columns of at least 18 rem, one column on a phone.

A **section** of the page is a class-less `<section>`: it gets `margin-top: var(--rhythm-section)`
(48 px) from the base layer, except the first, which has none. A `section` with an app's own class
gets nothing; keep it class-less or use `.card` for a boxed one. A page's blocks are 24 px apart
(`--rhythm-flow`); an app's own margin between blocks is `off-scale` unless it is a `--space-*` token.

A list of rows in a card or on the page is `<ul className="list"><li><span className="grow"><span
className="name">…</span><br><span className="meta">…</span></span>{action}</li></ul>` (`list()`):
name over an optional meta line, the action (a `ghost small` button) at the end; a row's action is
vertically centred on the name's line.

**States**: none (a card is a surface; a clickable card is a link inside it, not a `div` with
`onClick`). **Tokens**: `--card`, `--card-foreground`, `--border`, `--radius-card`, `--space-7`,
`--rhythm-section`, `--rhythm-flow`. **Audit rules**: `radius-consistency` (a card takes
`--radius-card`, and surfaces side by side share one radius), `one-sided-border` (no accent bar: a
card with a border on one side only, 2 px or wider or coloured, is an error on a kit part and a
warning on the app's own), `surface-distinct`, `viewport-spacing` (no vh/vw spacing), `measure`
(two-line text over 80 characters a line: `.prose` or `var(--layout-measure)`).

## 9. Badge, status pill, tag, chip

Four different things, four classes; pick by what it does:

```jsx
<span className="tag">Draft</span>
<span className="tag success">Live</span>              {/* primary | success | warning | danger */}

<span className="tag removable">
  Chef
  <button className="tag-remove" type="submit">
    {/* icon x */}<span className="visually-hidden">Remove Chef from Carla Ferreira</span>
  </button>
</span>

<span className="signal up"><span className="signal-mark up" aria-hidden="true" />Up</span>

<a className="chip" href="?m" aria-current="true">Mine <span className="chip-count">4</span></a>

<a className="button ghost" href="/inbox">Inbox <span className="badge" aria-hidden="true">3</span></a>
```

- **`.tag`** (`tag(text, tone?)`): a read-only label, a 20 px pill, 600 weight, muted text and
  a 1 px `--input` border; `.success`, `.warning`, `.danger` take the status colour on text and
  border; `.primary` is neutral text with an accent dot (never an accent outline). It shows something
  and does nothing. A tag in a list row's name wraps inside the row. It is the "status pill" and the
  "label chip" of a shadcn `Badge`.
- **`.tag.removable`** (`removableTag`): the tag with a 24 px round x button inside. The button's
  accessible name is its `visually-hidden` text, verb first and naming both sides: "Remove Chef from
  Carla Ferreira".
- **`.signal`** (`signal(text, 'up' | 'down' | ...)`): a monitored thing's state, a mark that is a
  *shape* as well as a colour, and the word. Use it for uptime and health, not for a label.
- **`.chip`** (`chipFilter()`, a filter): a pressable link, 32 px, `--radius-control` (it is a
  control, so the control's corner, not a pill), `aria-current="true"` marks the one in force (filled
  with the ink); `.chip-count` is the number. A group is `<nav className="chip-filter"
  aria-label="Type"><span className="chip-filter-label" aria-hidden="true">Type</span><ul><li>…`.
  On a phone put the same chips in a `sheet()`.
- **`.badge`**: a count on a control: a 20 px primary-filled pill with a tabular number; inside a
  button it gets a left margin. `hidden`, empty or `data-count="0"` hides it. `aria-hidden` and put
  the count in the control's accessible name ("Inbox, 3").

Never a bordered, button-radius box to label something: `looks-like-control` (error) reports it, and
the `.tag` pill is the answer. A pressable chip takes the control radius, a read-only tag stays a
pill (`control-radius` knows the difference).

**States**: none for `.tag`; `.chip` hover (border to ink) and `aria-current`; `.tag-remove` hover
(muted fill) and the focus ring. **Sizes**: `.tag` 20 px high; `.chip` 32 px (44 px tap on a phone);
`.tag-remove` 24 px (WCAG 2.5.8) and 44 px tap on a phone. **Tokens**: `--input`, `--muted-foreground`,
`--success`, `--warning`, `--danger`, `--primary`, `--foreground`, `--radius-control`,
`--text-chrome-label`. **Audit rules**: `looks-like-control`, `control-radius`, `hit-area`,
`target-size`, `contrast` (a coloured tag text on the card), `ai-slop` (not on a tag).

## 10. Tabs

**The kit has tabs from PR 186 (branch `kw141/menu-tabs`, D-165; not in 0.109.0).** Tabs switch between
views of one thing on one page (a customer's overview, contacts, invoices): never between pages (that
is the nav, or links in a `.chip-filter`) and never a setting (that is `segmented()`, section 3).

`Tabs` from `@forspring/ui/react` is controlled: keep the chosen `value` in state.

```jsx
<Tabs value={tab} onValueChange={setTab}>
  <TabList aria-label="Customer">
    <Tab value="overview">Overview</Tab>
    <Tab value="contacts">Contacts</Tab>
    <Tab value="invoices">Invoices</Tab>
  </TabList>
  <TabPanel value="overview">…</TabPanel>
  <TabPanel value="contacts">…</TabPanel>
  <TabPanel value="invoices">…</TabPanel>
</Tabs>
```

| Part | Draws | Notes |
| --- | --- | --- |
| `Tabs` (`value`, `onValueChange`) | `div.tabs` | `className` goes after `tabs` |
| `TabList` | `div.tab-list[role="tablist"][aria-orientation="horizontal"]` | needs `aria-label` or `aria-labelledby` |
| `Tab` (`value`) | `button.tab[role="tab"][aria-selected][aria-controls]`, `tabindex` 0 on the chosen and -1 on the rest | a real `<button type="button">` |
| `TabPanel` (`value`) | `div.tab-panel[role="tabpanel"][aria-labelledby][tabindex="0"]`, `hidden` unless chosen | `Tab` and `TabPanel` are paired by `value` |

- Keys: the arrows move to the previous or next tab and choose it at once (automatic activation),
  wrapping and following the page's direction; Home and End go to the first and last. Only the chosen
  tab is in the Tab order.
- Every panel is drawn, hidden but the chosen, so each `aria-controls` names an element and a
  half-filled form keeps its text when another tab is chosen. A costly panel draws its children on its
  own condition.
- The chosen tab is ink with a 2 px `--primary` rule under it (never colour alone). The row never
  wraps: on a phone it scrolls sideways and the focused tab scrolls into view; each tab is the touch
  floor tall under 560 px.
- Not tabs: `segmented()` (a radio *setting*, posts a value, no panels) and `.chip-filter` (links to the
  same page with a filter). The connect-an-agent panel's `.connect-choose` is that panel's own row.
- A hand-drawn tablist (Radix `Tabs` or the app's own) uses the same classes (`.tabs`, `.tab-list`,
  `.tab`, `.tab-panel`), buttons 32 px or taller with the `--control-touch` tap area under 560 px
  (`hit-area`), no `border-radius` literal, colours from roles only. A 1 px neutral underline on a tab
  is fine for `one-sided-border`; a 2 px or coloured accent bar on a *box* is not. Tabs draw no portal,
  so section 0's container note does not apply.

## 11. Toast and notice

Two different messages. A **notice** is in the page's flow and says what is true on this page. A
**toast** floats and says what just happened.

```jsx
<div className="notice error" role="alert">
  {/* icon alert-octagon */}
  <div className="notice-body"><span className="notice-label">Error</span>Could not save.</div>
</div>

<div className="notice success" role="status">
  {/* icon check */}
  <div className="notice-body"><span className="notice-label">Done</span>Saved.</div>
  <a className="button small success" href="/sites/bakery">View</a>
</div>
```

`notice({ tone, text, title, action, ref, lang })`: `.notice` plus `.success`, `.warning` or `.error`
(info is plain `.notice`); the icon, a `.notice-body` holding the `.notice-label` (the tone in a
word: "Error", "Done", "Warning", "Note", so the tone is never told by colour alone), an optional
`<strong className="notice-title">` and the text. The action is a `button small` in the tone: `ghost`
for info, `success` and `warning` filled, `critical` (a filled red button) for an error. `role="alert"`
for error and warning, `role="status"` for the rest. A platform error's reference is
`<p className="error-ref">Reference: <code>a1b2c3</code><br>Quote it if you contact us.</p>`.

**Error summary** (the failed submit, at the top of the form, `errorSummary({ lang, errors })`):

```jsx
<div className="notice error error-summary" id="error-summary" role="alert" tabIndex={-1}
     aria-labelledby="error-summary-title">
  {/* icon alert-octagon */}
  <div className="notice-body">
    <span className="notice-label">Error</span>
    <h2 className="notice-title" id="error-summary-title">Fix these fields</h2>
    <ul className="error-summary-list"><li><a href="#email">Enter an email</a></li></ul>
  </div>
</div>
```

Move focus to it when it mounts (`ref.current.focus()`; the helper's `autofocus` is for a full page
load); each link goes to its field's id.

**Toast** (`toast({ lang, tone, text, dismissHref })`, in a `toastRegion`):

```jsx
<section className="toast-region" aria-label="Messages">
  <div className="toast toast-success" id="toast" role="status" aria-live="polite">
    {/* icon check */}
    <p className="toast-text" id="toast-text"><span className="visually-hidden">Done: </span>Saved.</p>
    <span className="toast-actions">
      <button className="ghost small icon-only toast-dismiss" type="button" aria-describedby="toast-text"
              onClick={dismiss}>
        {/* icon x */}<span className="visually-hidden">Dismiss</span>
      </button>
    </span>
  </div>
</section>
```

`.toast-info`, `-success`, `-warning`, `-danger`. In the helper the dismiss control is a *link*
(`a.button.ghost.small.icon-only.toast-dismiss[href][data-toast-dismiss]`) so it works with no
script; an SPA has no no-script mode, and a `button` with the same classes is right (the CSS is
`.toast-dismiss.button.ghost`, so keep the `button` class on it: `<button className="button ghost small
icon-only toast-dismiss">`). **What `toastScript()` does and an SPA must do itself**: remove a toast on
dismiss; auto-hide a plain one after a delay (`data-toast-autohide`); for an undo toast
(`data-toast-undo`) show the `.toast-time` bar and seconds left, pause on hover and focus, dismiss on
Escape and when time runs out, and fire `ui:undo` before the POST. The region is a fixed corner
stack (`position: fixed`, bottom end, 26 rem wide); a toast with an action never hides itself.
Danger toasts are `role="alert"`; the rest polite status. Keep the region mounted so the live region
exists before its first message.

**States**: notice and toast have no busy or disabled state. *Invalid* is the error summary. *Focus*:
the dismiss and action controls have the kit's ring. **Tokens**: `--success`, `--warning`, `--danger`,
`--muted`, `--card`, `--border`, `--radius-card`, `--shadow-overlay`, `--space-*`, `--text-chrome-*`,
`--motion-duration-*`. **Audit rules**: `contrast` (the tone's text on its fill), `hit-area` and
`target-size` (the dismiss and the action), `control-radius` and `control-height` (the action button),
`one-sided-border` (no accent bar on a notice; the kit's has none), `ai-slop` (the words),
`customer-words` (in what a customer reads: say Integration, not connector).

## Gaps

What an SPA needs that the kit has no class for, so the console either hand-makes it from the tokens
or asks for a kit class. Which release carries what the earlier version of this list called a gap:

| Was gap | Now | Carried by | Released |
| --- | --- | --- | --- |
| 1. Anchored menu and popover | covered: `Menu`, `.menu-panel`, `.menu-item`, `.menu-item-danger`, `.menu-separator` (section 7) | PR 186 (D-165) | not in 0.109.0 |
| 2. Tabs | covered: `Tabs`, `.tabs`, `.tab-list`, `.tab`, `.tab-panel` (section 10) | PR 186 (D-165) | not in 0.109.0 |
| 3. Link-style button | covered: `.link` (section 1) | branch `kw149` (D-172), no PR number yet | **0.110.0** |
| React button with handlers, `asChild` | covered: `ActionButton`, `LinkButton` (section 1) | PR 188 (D-169) | not in 0.109.0 |
| React dialog | covered: `ActionDialog` (section 6) | PR 188 (D-170) | not in 0.109.0 |
| Several choices from a list | covered: `multiCombobox()` (section 4) | in `main` (D-154) | in main |
| Large button, chosen ghost, mono cell, table frame's aria label | covered: `.large`, `.selected` (or `aria-pressed` / `aria-current`), `.mono`, `table({ label })` | branch `kw149` (D-172) | **0.110.0** |

PR 186 and PR 188 are not in a release yet; the 0.109.0 package has none of the rows marked "not in
0.109.0" (and a link-style button only from 0.110.0: until then a plain `<a>` is the link). Still
open, numbered as before:

4. **Secondary filled button** (a grey filled shadcn `secondary`): none; `ghost` is the one non-primary
   look. A button with no border at rest is `bare`, for an icon.
5. **A lone checkbox or radio row**: `label.check` is in the CSS but no helper writes it; the markup is
   a bare input in a label. **A tri-state / indeterminate** checkbox: native only, no class.
6. **Single-choice searchable combobox, date picker, command palette**: only the native `select`. A
   multi-select with chips is `multiCombobox()` (in `main`, section 4); `removableTag` is a chip with
   an x.
7. **Dropdown button (split button)**, **toggle group of icon buttons**, **pagination as buttons**:
   `pagination()` draws links (a `nav` of previous, next and a range); no button variant.
8. **Table column resize, row expansion, sticky header, compact density, row hover fill, selected-row
   fill**: none. Sorting, filters, paging and checkbox selection exist (section 5).
9. **A progress bar and a spinner on their own**: `progress()` and `.spinner` exist but the spinner is
   scoped to a busy button (`button:has(> .spinner)`); a standalone loading state is
   `data-state loading` with skeleton lines.
10. **Avatar, breadcrumb trail in a page, accordion**: `.avatar` is the bar's user menu only;
    `crumbs()` writes `nav.crumbs`; a disclosure is the native `details`. No kit class for an app's own
    avatar.
11. **Toast with a button dismiss**: the kit's dismiss is a link (`a.button.toast-dismiss`); the CSS
    keys on `.toast-dismiss.button.ghost`, so a `button` needs the `button` class too (section 11).

What the console should do first for any of these: check `docs/usage.md` for a helper that already
draws it, then hand-make it from tokens only (no literal colour, radius or size, `--space-*` for every
gap), keep it in `forspring.components`-style small rules, and run `ui-audit` (`--basics-error` is the
default: every basics finding is an error) at 1280 and 380 px, light and dark. A false alarm gets a
named waiver in the repo's `.forspring-ui-allow.json`, with a reason that says what the rule misreads.
