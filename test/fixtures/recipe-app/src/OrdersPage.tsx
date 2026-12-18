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
