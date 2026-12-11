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

Link-style (a button that looks like text): **the kit has none.** A text link is a plain `<a>`
(link colour from the base layer, underlined). A link that needs the button's shape is
`<a className="button ghost">`. A button that must look like a link (inline "Resend code") has no
class: put it as an `<a>` with an `href`, or as a `ghost small` button. Do not restyle a `<button>`
to look like a link; the kit's `button` rule gives it a border and a fill that the app would fight.
(See Gaps.)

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
list in the system's theme all stay native. No `role="combobox"` widget exists: a searchable
combobox, a multi-select with chips and a "command" palette are gaps.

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
  and a keyboard can reach it. Edge shadows show there is more. Radius `--radius-card`, 1 px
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
  The menu it opens is not in the kit** (see section 7 and Gaps): the app draws the panel.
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

**What the kit's script does, and what an SPA does itself.** `dialogScript()` (the `DIALOG_SCRIPT`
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

**Gap: the kit has no class for an anchored menu, a dropdown, or a context menu.** What exists:

- `row-menu` and `bare` style a *trigger* button; they draw no panel.
- `details.switcher` / `details.bar-menu` (the bar's org, product and user menus) and
  `details.menu-context` are the bar's and the shell's own menus. They are `<details><summary>` with a
  `.bar-panel`, are scoped to `.bar-inner`, and are not meant as an app's general menu. The docs say:
  a menu is the bar's or the shell's, never a panel positioned by hand
  (docs/usage.md, "Overlays").
- `tooltip()` is a native `popover="auto"` (`.tooltip-wrap` > `button.tooltip-trigger[popovertarget]` +
  `span.tooltip[popover][role="tooltip"]`): a short text beside a label. It is an explanation, not a
  menu: no focusable items, no arrow-key navigation.

So an SPA that needs a row menu, a "..." menu, a user menu or a select-like popover has to draw it.
The way to make it pass: a native `popover` element (`popover="auto"`, light-dismiss and Escape for
free) opened by the trigger's `popovertarget` and positioned with CSS anchor positioning or beside
the trigger; its items `<button>`s (`role="menuitem"` only if you also implement the arrow keys), each
`ghost`-looking, the panel `--card`, 1 px `--border`, `--radius-panel`, `--shadow-overlay`, panel
padding the items add no more of (`menu-row-inset`: a menu's rows take the panel's padding and none of
their own, so their hover surfaces line up). Audit rules that will read it: `popover-anchor` (an open
popover within the anchor gap of its trigger, across its inline span, inside the window), `menu-row-inset`
(error), `radius-consistency` (a menu takes a `--radius-*` token, never a literal), `surface-distinct`,
`control-radius` on its buttons. Ask for a kit class (see Gaps) rather than inventing a look per app.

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

**Gap: the kit has no tabs component.** There is no `.tabs`, `.tab` or `[role="tablist"]` rule. The
nearest things:

- `segmented()` (section 3): a radio group drawn as a segmented bar: one choice among two to four
  short options that posts a value. Use it for a *setting* or a filter mode, and a form around it
  submits. It is not a `tablist`: no `aria-controls`, no panels.
- `.chip-filter` (section 9): links to the same page with a filter; for a filter, not a view switch.
- The connect-an-agent panel has a tab row of its own (`.connect-choose`, radios and labels with an
  accent edge under the chosen one), scoped to `.connect-panel`; its look is the one the kit would
  use for tabs (muted words, ink and a 2 px `--primary` edge rule on the chosen, 32 px high, the
  kit's focus ring), but the class is for that panel only. A 1 px neutral underline on a tab is fine
  for `one-sided-border`; a 2 px or coloured accent bar on a *box* is not.

If the console has real tabs (a view switch with panels), it either routes them as pages (a nav in the
kit's `menu`, or in the bar with `nav`, or links in a `.chip-filter`) or hand-draws a tablist and asks
for a kit class (see Gaps). Hand-drawn tabs must be buttons or links 32 px or taller with the kit's
`--control-touch` tap area under 560 px (`hit-area`), no `border-radius` literal, and colours from
roles only.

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
or asks for a kit class:

1. **Anchored menu and popover** (a row's "..." panel, a user menu, a select-like popover): only the
   trigger (`row-menu`, `bare`) and the bar's own `details.switcher` exist. No `.menu-panel`, no
   `.menu-item`. (Section 7.)
2. **Tabs** (a `tablist` with panels): none. `segmented()` is a radio setting, not tabs. (Section 10.)
3. **Link-style button** (an inline text action that is a `<button>`): none; a plain `<a>` is the link.
   (Section 1.)
4. **Secondary filled button** (a grey filled shadcn `secondary`): none; `ghost` is the one non-primary
   look. A button with no border at rest is `bare`, for an icon.
5. **A lone checkbox or radio row**: `label.check` is in the CSS but no helper writes it; the markup is
   a bare input in a label. **A tri-state / indeterminate** checkbox: native only, no class.
6. **Combobox, multi-select with chips, date picker, command palette**: only the native `select`, and
   `removableTag` for a chip with an x.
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
