# Data export v1: developer guide

User guide: [Export your expenses](../user/data-export-v1.md)

**Status:** on branch `feature-data-export-v1`, not merged into `main`. It is one of three alternative export implementations.

## Overview

v1 adds an **Export Data** button to the dashboard header. One click downloads every expense as a CSV file, newest first. There are no options, dialogs or new dependencies.

The feature reuses the CSV module behind the Expenses page's existing **Export CSV** button. It also changes that module's column order, so **both** exports are affected.

| File | Change from `main` |
|---|---|
| [src/app/page.tsx](../../src/app/page.tsx) | Adds the button, in a flex container with the existing "Add expense" button |
| [src/lib/csv.ts](../../src/lib/csv.ts) | Column order changes from Date, Category, Description, Amount to Date, Category, Amount, Description |

## Data flow

```
useExpenses().expenses
  → sortExpenses(expenses, "date-desc")
  → downloadCsv(rows)
      → expensesToCsv(rows)       CSV string
      → Blob → object URL → temporary <a download> → click
```

Everything runs in the browser; no request is sent to a server.

## Key code

### `DashboardPage` in `src/app/page.tsx`

The button calls `downloadCsv(sortExpenses(expenses, "date-desc"))` inline. It is disabled when `expenses.length === 0`. While storage is loading, the page returns `DashboardSkeleton`, so the button isn't rendered.

### `src/lib/csv.ts`

| Function | Purpose |
|---|---|
| `expensesToCsv(expenses: Expense[]): string` | Builds the header and rows. It keeps the order it is given. |
| `downloadCsv(expenses: Expense[], filename?: string): void` | Adds the byte-order mark and starts the download. `filename` defaults to `expenses-${todayISO()}.csv`. |
| `escapeCell(value: string): string` | Escapes one cell. Private to the module. |

### Reused code

- `sortExpenses(expenses: Expense[], sort: SortKey): Expense[]` in [src/lib/analytics.ts](../../src/lib/analytics.ts) returns a sorted copy. With `"date-desc"`, expenses on the same date are ordered by `createdAt`, newest first.
- `useExpenses()` in [src/hooks/useExpenses.tsx](../../src/hooks/useExpenses.tsx) supplies the expenses.
- `todayISO()` in [src/lib/format.ts](../../src/lib/format.ts) gives the local date for the file name.

## File format

| Column | Source | Format |
|---|---|---|
| Date | `date` | `YYYY-MM-DD`, as stored |
| Category | `category` | One of the six category names |
| Amount | `amount` | `toFixed(2)`, with no currency symbol or thousands separator |
| Description | `description` | Text |

`id`, `createdAt` and `updatedAt` are not exported.

The file is UTF-8 with a byte-order mark. Lines are separated by CRLF, with none after the last row.

Example, from running `sortExpenses` and `expensesToCsv` on three made-up expenses:

```csv
Date,Category,Amount,Description
2026-12-08,Other,3.00,Later same day
2026-12-08,Food,12.50,"Lunch, ""team"""
2026-12-01,Bills,80.00,'-10% promo
```

`escapeCell` works in two steps:

1. A cell starting with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'`, which blocks spreadsheet formula injection.
2. A cell containing a comma, double quote or line break is wrapped in double quotes, and its own double quotes are doubled.

## Storage

The feature stores nothing and doesn't change the `Expense` type or the storage key. It exports the expenses held in React state, so it still works for the current session if saving to `localStorage` has failed.

## Design decisions

- **One serializer.** Both exports call `downloadCsv()`, so their format can't drift apart.
- **Sort at the call site.** `expensesToCsv` keeps its input order, which lets the Expenses page export the user's chosen sort.
- **Everything, not a selection.** Filtered exports stay on the Expenses page.

The two buttons behave differently:

| | Export Data (dashboard) | Export CSV (Expenses page) |
|---|---|---|
| Rows | All expenses | Filtered expenses |
| Order | Newest first | Selected sort |
| Success toast | No | Yes |
| Error handling | None | `try`/`catch` with an error toast |
| Icon | No | Yes |

## Limitations

- **Failures are silent.** If `downloadCsv` throws, the user sees nothing. The handler has no `try`/`catch`, and React error boundaries such as `error.tsx` don't catch errors from event handlers. `handleExport` in [src/app/expenses/page.tsx](../../src/app/expenses/page.tsx) shows the pattern to copy.
- **No success message.** The browser's own download notice is the only feedback.
- **Column order changed for existing users.** Anything that reads the old Export CSV file by column position will need updating.
- **The injection guard alters text.** A description that starts with a guarded character is exported with an extra `'`.
- **Same default file name.** Both exports use it, so two on one day are told apart only by whatever the browser adds to the name.
- **CSV only**, and the app has no CSV import, so an exported file can't be loaded back in.

## Testing

There are no automated tests. CLAUDE.md records that the owner tried the button on the dev server on 2026-12-10 and it worked. On 2026-12-22, a production build was run in headless Chrome to take the user guide's screenshots. **Export Data** downloaded all 149 sample expenses, and the file opened in Excel with the right columns. Excel's default column width was too narrow for the dates, so they showed as `########` until the column was widened.

The feature hasn't been tested in Safari or on mobile devices.
