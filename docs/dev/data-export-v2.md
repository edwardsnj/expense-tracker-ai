# Data export v2: developer guide

User guide: [Export your expenses](../user/data-export-v2.md)

**Status:** on branch `feature-data-export-v2`, not merged into `main`. It is one of three alternative export implementations.

## Overview

v2 replaces the Expenses page's one-click CSV export with an export drawer. Users pick a format (CSV, JSON or PDF), filter and sort the data, name the file, and see a live summary and preview before downloading.

The drawer opens from **Export data** on the dashboard and **Export…** on the Expenses page. Everything runs in the browser, and there are no new runtime dependencies; the PDF writer is part of this repo.

## Data flow

```
openExport(preset?)                          AppShell, via useExpenseModal()
  → ExportDrawer                             options = defaults + preset
      → selectForExport(expenses, options)   filter, then sort
      → summarize(rows)                      counts and totals
      → validateExport(options, extension)   errors that block the export
      → ExportOptionsPanel / ExportPreview

Export button or Ctrl/Cmd+Enter
  → buildExport(rows, options)
      → EXPORT_FORMATS[format].build(ctx)    string or Uint8Array
      → { blob, filename }
  → downloadBlob(blob, filename)
  → success toast, and the drawer closes
```

## Key files

### UI

| File | Role |
|---|---|
| [src/components/AppShell.tsx](../../src/components/AppShell.tsx) | Owns the drawer. `openExport(preset?: ExportPreset)` is added to `useExpenseModal()`. |
| [src/components/Drawer.tsx](../../src/components/Drawer.tsx) | Generic side panel: focus trap, Escape and backdrop to close, focus restored on close. `locked` disables closing while busy. |
| [src/components/export/ExportDrawer.tsx](../../src/components/export/ExportDrawer.tsx) | Holds the option state, derives the rows, summary and errors, and runs the export. |
| [src/components/export/ExportOptionsPanel.tsx](../../src/components/export/ExportOptionsPanel.tsx) | The five numbered option sections. Holds no state. |
| [src/components/export/ExportPreview.tsx](../../src/components/export/ExportPreview.tsx) | Summary card, table preview (first 100 rows) and raw preview (first 12 records). |

`ExportPreset` is `Partial<Omit<ExportOptions, "filename">>`. The dashboard passes no preset. The Expenses page passes its current dates, category, search and sort.

### Logic

[src/lib/export/index.ts](../../src/lib/export/index.ts) re-exports the types and selection helpers, so components import only from `@/lib/export`.

| Function | File | Purpose |
|---|---|---|
| `buildExport(rows: Expense[], options: ExportOptions, generatedAt?: Date): { blob: Blob; filename: string }` | `index.ts` | Builds the file |
| `previewText(rows: Expense[], options: ExportOptions, limit: number): string` | `index.ts` | Raw preview text; `""` for PDF |
| `downloadBlob(blob: Blob, filename: string): void` | `index.ts` | Starts the download |
| `selectForExport(expenses: Expense[], o: Omit<ExportOptions, "filename">): Expense[]` | [selection.ts](../../src/lib/export/selection.ts) | Filters and sorts |
| `summarize(rows: Expense[]): ExportSummary` | `selection.ts` | Count, total, average, date span and category totals |
| `validateExport(o: ExportOptions, extension: string): ExportErrors` | `selection.ts` | Range, category and file name errors |
| `sanitizeFilename(name: string, extension: string): string` | `selection.ts` | Cleans the file name |
| `buildPdfReport(ctx: ExportContext): Uint8Array` | [pdfReport.ts](../../src/lib/export/pdfReport.ts) | Lays out the report |
| `PdfDocument`, `textWidth`, `fitText` | [pdf.ts](../../src/lib/export/pdf.ts) | Low-level PDF writer and text measurement |

`selectForExport` reuses `filterExpenses` and `sortExpenses` from [src/lib/analytics.ts](../../src/lib/analytics.ts). The CSV text comes from `expensesToCsv` in [src/lib/csv.ts](../../src/lib/csv.ts); `downloadCsv` has been removed from that file.

## Data shapes

The types are in [src/lib/export/types.ts](../../src/lib/export/types.ts).

```ts
interface ExportOptions {
  format: "csv" | "json" | "pdf";
  from: string;           // inclusive YYYY-MM-DD, "" = unbounded
  to: string;
  categories: Category[];
  search: string;
  sort: SortKey;
  filename: string;       // without extension
}
```

Defaults: CSV, all dates, all categories, no search, newest first.

### Storage

Nothing is saved. Options live in component state and are lost when the drawer closes. The `Expense` type and the `localStorage` key are unchanged.

## File formats

**CSV:** columns are Date, Category, Description, Amount. It is UTF-8 with a byte-order mark and CRLF line breaks. Cells starting with `=`, `+`, `-`, `@`, tab or carriage return get a leading `'` to block formula injection.

**JSON:** full records, including `id`, `createdAt` and `updatedAt`, plus metadata:

```json
{
  "meta": {
    "app": "Ledgerly",
    "schemaVersion": 1,
    "generatedAt": "2026-12-22T19:19:43.616Z",
    "filters": { "from": null, "to": null, "categories": "all", "search": null },
    "sort": "date-desc",
    "count": 149,
    "total": 6989.05
  },
  "expenses": []
}
```

This is the metadata from a real export, with the records left out. When only some categories are selected, `categories` is an array.

**PDF:** US Letter, version 1.4. It contains the active filters, summary tiles, a category breakdown, a transactions table with repeated headers, a total row and page numbers. It uses the built-in Helvetica fonts with WinAnsiEncoding, so no fonts are embedded.

## Adding a format

1. Add its id to `ExportFormat` in `types.ts`.
2. Add an `ExportFormatSpec` to `EXPORT_FORMATS` and its id to `EXPORT_FORMAT_ORDER` in `index.ts`.

The UI reads its labels, extension and preview support from the spec. The format buttons are in a three-column grid, so a fourth would wrap.

## Design decisions

- **Format registry.** Format differences live in `EXPORT_FORMATS`, not in UI branches.
- **Fresh state each time.** AppShell mounts the drawer only while it's open, with a new `key` each time.
- **File name follows the dates until edited.** `customFilename` is `null` while the suggestion is in use. **Use suggested** sets it back to `null`.
- **Paint before building.** `nextPaint()` lets the busy state appear before file generation blocks the main thread.
- **Hand-written PDF.** This keeps runtime dependencies to `next`, `react` and `react-dom`.

## Edge cases

- **Search also matches category names.** The field is labelled "Description or amount contains", but `filterExpenses` searches category too. Searching "food" returns every Food expense.
- **Category counts** reflect the date range and search, but not which categories are ticked.
- **Blocked exports.** With no matching rows, the footer says "Nothing to export". This includes a reversed date range or no categories, which also show their own error. "Fix the highlighted options" appears only when rows match but the file name is empty. The footer reason is hidden below the `md` breakpoint.
- **File names.** Characters that are illegal on common file systems are removed, a typed matching extension is dropped, and the name is cut to 120 characters. Windows reserved names such as `CON` aren't handled.
- **Build failures** show an error in the footer and keep the drawer open.

## Limitations

- Characters outside WinAnsi, such as emoji and Chinese, Japanese or Korean text, print as `?` in PDFs. CSV and JSON are unaffected.
- Long descriptions are shortened with `…` in PDFs.
- The PDF has no layout preview; the drawer shows its rows as a table.
- Files are generated on the main thread, so very large exports could freeze the page briefly. This hasn't been measured.
- The app has no import, so a JSON export can't be loaded back in.

## Testing

There are no automated tests. CLAUDE.md records that the drawer was tried in Firefox on 2026-12-10 and worked.

On 2026-12-22, a production build was run in headless Chrome with 149 sample expenses:

- All three formats downloaded. The CSV and JSON each held 149 records.
- The PDF, filtered to 54 records, had 2 pages and rendered correctly in Poppler.
- The Expenses page preset, validation messages, file name cleanup, Ctrl+Enter and Escape worked as described here.
- The CSV opened in Excel with the right columns. Dates showed as `########` at the default column width.

The drawer's layout was also checked at phone width (390 px). It hasn't been tested in Safari or on real mobile devices.
