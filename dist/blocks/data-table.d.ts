import { type ReactElement, type ReactNode } from 'react';
export type DataTableLang = 'da' | 'en';
export type DataTableColumn<Row> = {
    /** The column's name: the sort key, and the row's field the default cell reads. */
    key: string;
    /** The header's words. */
    header: string;
    /** Draws the cell. Default: the row's field of this `key` as text, an en dash when it is empty. */
    cell?: (row: Row, index: number) => ReactNode;
    /** `end` for a column of numbers or money: right aligned (left to right text) in tabular figures. Default `start`. */
    align?: 'start' | 'end';
    /** The header is a button that asks for a sort (needs `onSortChange`). */
    sortable?: boolean;
    /** This column's cells are the row's headers (`th scope="row"`): the one that names the row. */
    rowHeader?: boolean;
};
export type DataTableSort = {
    key: string;
    dir: 'asc' | 'desc';
};
export type DataTableRowAction = {
    /** Passed to `onSelect` of the table's menu and kept as the item's value. */
    value: string;
    label: string;
    /** A link (it goes somewhere) instead of a button. */
    href?: string;
    /** Loses something: drawn in the danger colour, last, after a separator. */
    destructive?: boolean;
    disabled?: boolean;
    onSelect?: () => void;
};
export type DataTablePaging = {
    /** The page shown, from 1. */
    page: number;
    pageSize: number;
    /** All the rows there are, not the rows given. */
    total: number;
    onPageChange: (page: number) => void;
};
export type DataTableProps<Row> = {
    columns: DataTableColumn<Row>[];
    rows: Row[];
    /** A stable key of a row (its id). */
    rowKey: (row: Row) => string;
    /** What the table is, for a screen reader: the region's name, and the caption unless `caption` is given. */
    label: string;
    /** A visible caption above the table. */
    caption?: string;
    lang?: DataTableLang;
    /** The sort in force, or null for none. Controlled. */
    sort?: DataTableSort | null;
    /** A sortable header was pressed: the next sort (asc, then desc, then null). */
    onSortChange?: (next: DataTableSort | null) => void;
    /** A row's actions: none, one small button, or from two the row menu. */
    rowActions?: (row: Row) => DataTableRowAction[];
    /** Names a row for its actions' accessible names ("Actions for Acme Energi"). */
    rowName?: (row: Row) => string;
    /** Above the table: search, filters (FilterBar). */
    filters?: ReactNode;
    /** Shown instead of the rows when there are none. */
    empty?: ReactNode;
    /** Shown instead of the rows while they load; the region says it is busy. */
    loading?: boolean;
    loadingSlot?: ReactNode;
    paging?: DataTablePaging;
};
export declare function DataTable<Row>(props: DataTableProps<Row>): ReactElement;
