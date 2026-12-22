# Build an app on the kit

This is the one way to give an app on its own origin the Forspring look (D-263). Pin `@forspring/ui` to a tag, bundle its
CSS, fonts and blocks into the app, give the app its own accent and logo, and pass the audit. There is no hosted copy for
apps: `ui.appspring.app/dist` has no version and is not for apps.

Each file below is the same file in `test/fixtures/recipe-app/` (`test/recipe-app.test.ts` compares them), and
`test/audit-pages-browser.test.ts` audits the page they draw.

## 1. Install

```sh
pnpm add github:forspringai/ui#v0.125.0 react react-dom
pnpm add -D vite @vitejs/plugin-react tailwindcss @tailwindcss/vite typescript @types/react @types/react-dom playwright
```

- Use the newest tag (`git ls-remote --tags https://github.com/forspringai/ui 'v*'`). v0.125.0 was the newest when this
  page was written.
- The kit needs React 18 or later and brings no React of its own.

## 2. The build and the CSS

```ts vite.config.ts
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Every built URL starts at the root (/assets/...), so a nested route such as /tickets/42 loads the same files.
  base: '/',
  plugins: [react(), tailwindcss()],
  // The kit's colours are light-dark(): keep it. An older CSS target rewrites it, and dark mode breaks.
  build: { cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'] },
})
```

```html index.html
<!doctype html>
<html lang="en" data-product="appspring">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Orders · Acme Orders</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- Dark mode follows the system. To keep a person's choice, set `data-theme="dark"` or `"light"` on `<html>`.
- No `<base>` tag: the host serves apps with the CSP `base-uri 'none'`, and the browser ignores it. Every path starts at the
  root instead (`base: '/'` above, the logo's `/assets/...`), so a nested route such as `/tickets/42` finds its files.

```css src/app.css
@import "tailwindcss";
@import "@forspring/ui/theme.css";
@import "@forspring/ui/fonts.css";
@import "@forspring/ui/components.css";
@import "@forspring/ui/shadcn-theme.css";
@source "../node_modules/@forspring/ui/dist/blocks";
```

- Keep this order. `theme.css` brings `tokens.css` and the kit's Tailwind names (`rounded-card`, `text-content-small`)
  that the blocks use. `shadcn-theme.css` brings `shadcn.css`.
- Tailwind does not read `node_modules`. The `@source` line makes it write the classes of the blocks.

```tsx src/main.tsx
import { createRoot } from 'react-dom/client'
import './app.css'
import { OrdersPage } from './OrdersPage.tsx'

createRoot(document.getElementById('root')!).render(<OrdersPage />)
```

## 3. The app's own look

```json src/theme.json
{
  "$schema": "../node_modules/@forspring/ui/schema/customer-theme.schema.json",
  "level": "brand",
  "brand": {
    "accent": { "light": "#0b6e8a", "dark": "#7cc8e0" },
    "logo": { "light": "/assets/acme-orders.svg", "alt": "Acme Orders" }
  }
}
```

- Put the logo in `public/assets/acme-orders.svg`. Vite serves `public/` at the root, so its path is `/assets/acme-orders.svg`,
  with one leading slash.
- Give the accent as a pair. With light only, the kit makes the dark one and warns (`theme.accent.dark_derived`).
- `customerTheme(file, { product: 'appspring' })` from `@forspring/ui/theme` returns `css` and `logo`. Put `css` in a
  `<style>` inside the element that has `data-customer-theme`, as the page below does. It changes colour roles only.
- `customerTheme` throws `ThemeRefused`, and the build fails, for: a logo path with two leading slashes, `..`, a backslash or
  a scheme other than https (`theme.logo.unsafe_url`); a logo with no alt (`theme.logo.alt_missing`); an accent under 4.5:1 on
  the page, card or muted surface (`theme.accent.contrast`), or its label under 4.5:1 on it
  (`theme.accent.label_contrast`); level `guideline` (`theme.guideline.unavailable`); an unknown key (`theme.schema`).
  `validateTheme(file)` lists the errors and warnings and does not throw.

## 4. A page

```tsx src/OrdersPage.tsx
import { AppShell, Button, DataTable, type DataTableColumn, FormBlock, FormField, Input, PageHeader, Select } from '@forspring/ui/blocks'
import { customerTheme } from '@forspring/ui/theme'
import themeFile from './theme.json'

// Throws ThemeRefused when the file is refused, so a bad theme fails the build.
const theme = customerTheme(themeFile, { product: 'appspring' })

type Order = { id: string; customer: string; status: string; total: string }

const ORDERS: Order[] = [
  { id: 'A-1041', customer: 'Globex Foods', status: 'Open', total: '12,400.00' },
  { id: 'A-1042', customer: 'Holm Snedkeri', status: 'Shipped', total: '3,150.00' },
]

const COLUMNS: DataTableColumn<Order>[] = [
  { key: 'id', header: 'Order', rowHeader: true },
  { key: 'customer', header: 'Customer' },
  { key: 'status', header: 'Status' },
  { key: 'total', header: 'Total (DKK)', align: 'end' },
]

const USER = { name: 'Petra Example', email: 'petra@example.com', accountHref: '/account', signOut: { action: '/sign-out' } }
const APP = { key: 'appspring' as const, name: 'AppSpring', app: { name: 'Acme Orders', logo: theme.logo?.light } }

export function OrdersPage() {
  return (
    <div data-kit="" data-customer-theme="">
      <style>{theme.css}</style>
      <AppShell lang="en" product={APP} user={USER} orgs={[{ name: 'Acme Energi', role: 'admin', href: '/', current: true }]}>
        <PageHeader title="Orders" lede="Open orders and the ones shipped this month." primary={{ label: 'New order' }} />
        <DataTable label="Orders" columns={COLUMNS} rows={ORDERS} rowKey={(o) => o.id}
          filters={<Button variant="outline" asChild><a href="orders.csv">Download CSV</a></Button>} />
        <FormBlock legend="New order" onSubmit={(e) => e.preventDefault()}>
          <FormField name="customer" label="Customer" required><Input /></FormField>
          <FormField name="status" label="Status" hint="Open until the goods leave the warehouse.">
            <Select defaultValue="open"><option value="open">Open</option><option value="shipped">Shipped</option></Select>
          </FormField>
        </FormBlock>
      </AppShell>
    </div>
  )
}
```

- `AppShell` draws the bar and `<main id="main">`. `PageHeader` draws the one h1. `data-kit` goes on the app's root.
- Draw tables, forms, buttons and headers with the blocks (docs/usage.md, "AppSpring blocks").

## 5. The gate

Serve the build in one shell and audit it in another:

```sh
pnpm exec vite build && pnpm exec vite preview --port 4173
pnpm exec ui-audit http://127.0.0.1:4173/ --product appspring --theme src/theme.json --rich-app --widths 390,1440 --budget-js 120kb --wait-for 'main#main' --format text
```

- The audit runs light and dark at each width. `--theme` makes the theme's accent a colour the audit knows. The page is done when the last line says `errors 0`. Fix each warning or
  know why it is there. Never add a waiver to `.forspring-ui-allow.json` yourself: report the finding to a person.
- The audit needs Chromium once per machine: `pnpm exec playwright install chromium`.
- In CI, run `forspring-ui-lint` (a script `"lint:ui": "forspring-ui-lint"`) with this file. It fails on the app's own CSS
  for a table, tag, button, header or form (docs/usage.md, "Local styles").

```json forspring-ui-lint.json
{ "css": ["src/**/*.css"], "sources": ["src/**/*.{ts,tsx,html}", "index.html"] }
```

Do not write a colour: no hex, `rgb()` or colour name in code or CSS. Use the roles (`bg-card`, `text-muted-foreground`,
`border-border`). Do not write a size: no px and no arbitrary value (`p-[13px]`). Use the 4 px scale (`gap-4`) and the kit's
type names (`text-content-body`). Do not restyle a block. If the kit has no part for what you need, ask for it in the kit.

## 6. Pin and bump

- Pin a tag: `github:forspringai/ui#v0.125.0`. Never a branch, `main` or the hosted `dist`.
- When the kit tags a new version, run `pnpm add github:forspringai/ui#<new tag>`, build, and run the audit (390 and
  1440 px, light and dark) and the lint again. Commit package.json and the lockfile together.
