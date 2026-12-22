# Data export: code analysis of three implementations

**Date:** 2026-12-21. Updated 2026-12-22 with results from running v3 in a browser.
**Branches compared:** `feature-data-export-v1`, `feature-data-export-v2`, `feature-data-export-v3`. Each branches from `main` at `b8996eb` and none is merged.

**Method.** Each branch was read as its full diff against `main` (`git diff main...<branch>`), plus the `main` files that the diffs depend on (`lib/csv.ts`, `lib/analytics.ts`, `components/Modal.tsx`, `lib/format.ts`). No branch was built or run for the original analysis, so statements about build and browser status come from each branch's own `CLAUDE.md` unless noted. On 2026-12-22, v3 was built and run in headless Chrome with 149 sample expenses while its docs were being written (§4.12). v1 and v2 were run the same way; their results are in each branch's `docs/dev/` guide and aren't repeated here. References use the form `branch:path:line`.

---

## 1. At a glance

| | **v1: one-button CSV** | **v2: export drawer** | **v3: Share & export hub** |
|---|---|---|---|
| Code changed (excluding docs) | 2 files, +16 / −5 | 15 files, +1,386 / −35 | 23 files, +3,396 / −15 |
| New files | 0 | 8 | 17 (2 routes) |
| Formats | CSV | CSV, JSON, PDF (hand-written writer) | CSV, JSON, TSV to clipboard; print-to-PDF on the share page |
| Data selection | All expenses, newest first | Date range and presets, categories, search, sort | Fixed report templates × periods (no category or search filter) |
| Destinations | Download | Download | Download and share link (real); email and 5 cloud apps (simulated) |
| Entry points | Dashboard button (Expenses page unchanged) | Dashboard and Expenses page, both opening one drawer | Dashboard button, `/export` page, sidebar badge (Expenses page unchanged) |
| New runtime dependencies | None | None | None |
| New persisted state | None | None | `ledgerly-cloud:v1` (connections, schedules, links, history) |
| Browser-tested (per the branch's CLAUDE.md) | Dev server, by the owner | Firefox, and PDFs checked in Poppler | Headless Chrome, 2026-12-22: main flows work, no page errors (§4.12). Not yet tried in Firefox or by hand. |
| Follows CLAUDE.md conventions | Yes | Yes | Mostly. It adds page-level modals and a second storage owner (§5.3) |

---

## 2. Version 1: one-button CSV export

### 2.1 Files created or modified

| File | Change |
|---|---|
| `src/app/page.tsx` | Adds an "Export Data" button to the dashboard header and wraps it with the existing "Add expense" button in a flex container. |
| `src/lib/csv.ts` | Changes the column order from Date, Category, Description, Amount to **Date, Category, Amount, Description**. |
| `CLAUDE.md`, `README.md`, `Requirements.md` | Document the button and the new column order. |

No files are created.

### 2.2 Architecture overview

v1 adds no new layer. It reuses the CSV module that already exists on `main`:

```
DashboardPage ──onClick──► sortExpenses(expenses, "date-desc") ──► downloadCsv(rows)
                                                                     ├─ expensesToCsv() → string
                                                                     └─ Blob → object URL → <a download> click
```

### 2.3 Key components and responsibilities

- **`DashboardPage`** (`v1:src/app/page.tsx`) renders the button. The button is disabled when `expenses.length === 0`.
- **`downloadCsv` / `expensesToCsv` / `escapeCell`** (`lib/csv.ts`, unchanged apart from column order) serialize the rows, escape the cells, add the BOM, and trigger the download.

### 2.4 Libraries and dependencies

None beyond the platform: `Blob`, `URL.createObjectURL` and an anchor with a `download` attribute.

### 2.5 Implementation patterns

- **Reuse over abstraction.** It calls the existing download function directly.
- The export is computed inline in the click handler, with no memoization or state.

### 2.6 Complexity

Trivial: about 15 lines. A reviewer can check it in a minute.

### 2.7 Error handling

- **None at the call site.** The existing Expenses page handler on `main` wraps `downloadCsv` in `try/catch`, shows an error toast on failure, and shows "Exported N expenses" on success. The dashboard button does neither, so a failure is silent: an exception in an event handler isn't caught by `error.tsx` and only reaches the console. Success gives no feedback either. This is inconsistent with the page next door.
- The empty data set is handled by disabling the button.

### 2.8 Security

- It inherits `main`'s CSV hardening. Cells that start with `= + - @ \t \r` get a `'` prefix to block formula injection, and cells that contain `" , \n \r` are quoted. Amounts are always positive (form validation requires > 0), so the `-` rule never mangles numbers.
- Nothing leaves the browser.

### 2.9 Performance

One sort (O(n log n)) and one string build, run synchronously. localStorage caps data at about 5 MB, so this is negligible.

### 2.10 Extensibility and maintainability

- Easy to maintain because almost nothing is added.
- Not extensible: adding a format or filter means building what v2 has.
- **Side effect to note:** the column reorder also changes the Expenses page's "Export CSV" file, because both use `expensesToCsv`. Anyone who imports these files into a spreadsheet by column position would break. The v1 docs record the change; v2 and v3 keep the original order.

### 2.11 Technical deep dive

- **How export works:** clicking the button sorts all expenses by date, newest first, and calls `downloadCsv`.
- **File generation:** a string is built in memory. `"\uFEFF"` (BOM) and the CSV text go into a `Blob` of type `text/csv;charset=utf-8`. The object URL is revoked with `setTimeout(…, 0)`. The file name is `expenses-YYYY-MM-DD.csv`, the same as on the Expenses page.
- **User interaction:** a single click with no options, and the button is disabled when there is no data.
- **State management:** none. It reads `expenses` from `useExpenses()`.
- **Edge cases:** empty data is handled. There is no feedback on success or failure, and the full data set is always exported, so the dashboard offers no filtering.

---

## 3. Version 2: advanced local export drawer (CSV, JSON, PDF)

### 3.1 Files created or modified

| File | Status | Lines | Role |
|---|---|---|---|
| `src/components/Drawer.tsx` | new | 109 | Generic right-hand side panel: focus trap, Escape and backdrop close, lock while busy |
| `src/components/export/ExportDrawer.tsx` | new | 169 | Container: options state, derived data, validation, export action, Ctrl+Enter shortcut |
| `src/components/export/ExportOptionsPanel.tsx` | new | 265 | Presentational form in five steps: format, date range, categories, refine, file name |
| `src/components/export/ExportPreview.tsx` | new | 170 | Summary card, plus a table preview (first 100 rows) or a raw-text preview (first 12 rows) |
| `src/lib/export/types.ts` | new | 42 | `ExportOptions`, `ExportSummary`, `ExportContext`, `ExportFormatSpec` |
| `src/lib/export/index.ts` | new | 102 | Format registry `EXPORT_FORMATS`, `buildExport`, `previewText`, `downloadBlob`, JSON builder |
| `src/lib/export/selection.ts` | new | 129 | Filtering, summary, date presets, file name suggestion and sanitizing, validation |
| `src/lib/export/pdf.ts` | new | 199 | Hand-written PDF 1.4 writer (Helvetica AFM widths, WinAnsi encoding, xref table) |
| `src/lib/export/pdfReport.ts` | new | 147 | Paginated report layout: title, filters, summary tiles, category table, transactions, footers |
| `src/components/AppShell.tsx` | modified | +9 | `openExport(preset?)` on the shared context; mounts `ExportDrawer` only while open, with a fresh `key` each time |
| `src/app/page.tsx` | modified | | "Export data" button on the dashboard |
| `src/app/expenses/page.tsx` | modified | | "Export CSV" becomes "Export…", which opens the drawer pre-filled with the list's filters and sort |
| `src/lib/csv.ts` | modified | −13 | `downloadCsv` removed; `expensesToCsv` kept |
| `src/components/Icons.tsx` | modified | +19 | `CheckIcon`, `FileTextIcon`, `SpinnerIcon` |
| `tailwind.config.ts` | modified | +5 | `drawer-in` animation |
| `CLAUDE.md`, `README.md`, `Requirements.md` | modified | | Docs |

### 3.2 Architecture overview

The design has three clear layers, and pure logic is kept separate from React, as the project's conventions require:

```
UI (React)                     Domain (pure TS, lib/export/)                Output
─────────────                  ──────────────────────────────                ──────
AppShell ── openExport(preset)
  └─ ExportDrawer (container) ─► selectInRange / selectForExport ─► rows
       ├─ ExportOptionsPanel     summarize(rows) ─► summary
       ├─ ExportPreview ───────► previewText(rows, options, 12)
       └─ handleExport ────────► buildExport(rows, options)
                                   └─ EXPORT_FORMATS[format].build(ctx)
                                        ├─ csv  → "\uFEFF" + expensesToCsv
                                        ├─ json → buildJson (meta + records)
                                        └─ pdf  → buildPdfReport → PdfDocument.toBytes()
                                 downloadBlob(blob, filename) ──────────────► file
```

### 3.3 Key components and responsibilities

- **`Drawer`** (`v2:src/components/Drawer.tsx`) is a reusable dialog with `role="dialog"` and `aria-modal`. It traps Tab inside the panel (line 37 onward), closes on Escape or a backdrop click unless `locked`, locks body scroll, focuses `[data-autofocus]`, and restores focus when it closes. It's more complete than the existing `Modal`, which has no focus trap.
- **`ExportDrawer`** owns the state. It derives `rows`, `summary` and `categoryCounts` with `useMemo`, runs `validateExport`, computes `canExport` and a `blockedReason`, and runs the export (line 63).
- **`ExportOptionsPanel`** is fully controlled through `onChange(patch)`. Its `<fieldset disabled={busy}>` freezes every input while a file is generated. Categories are always kept in their canonical order, so file names and metadata stay stable.
- **`ExportPreview`** shows a summary (records, total, average, date span, a stacked bar of the category split) and a Table or Raw tab. Raw is offered only for text formats (`spec.isText`).
- **`EXPORT_FORMATS`** (`v2:src/lib/export/index.ts:40`) is a registry of `ExportFormatSpec` objects (`id`, `label`, `extension`, `mimeType`, `isText`, `build(ctx)`). The UI iterates over the registry and never branches on the format.
- **`PdfDocument`** (`v2:src/lib/export/pdf.ts`) is a minimal PDF writer. It records drawing operations per page, then serializes objects, byte offsets, the xref table and the trailer. Text is written as hex strings, and widths come from embedded Helvetica and Helvetica-Bold AFM tables, so right alignment and ellipsis truncation (`fitText`, a binary search) are exact for ASCII.
- **`buildPdfReport`** lays out a US-Letter report. `ensureSpace()` handles pagination and repeats table headers on each new page. Footers ("Page X of Y") are drawn in a second pass once the page count is known.

### 3.4 Libraries and dependencies

None added. The PDF is generated without a library. The cost is that only the 14 standard fonts are available: characters outside Windows-1252 (emoji, CJK, most non-Latin scripts) print as `?`, as the branch's docs say.

### 3.5 Implementation patterns

- **Strategy registry:** formats are data, not `if`/`switch` branches.
- **Container and presentational split:** `ExportDrawer` versus `ExportOptionsPanel` and `ExportPreview`.
- **Derived state instead of synced state.** `customFilename: string | null`, where `null` means "follow the suggested name". The suggestion follows the date range until the user edits it, and "Use suggested" resets it, so no effect is needed to keep them in sync.
- **Remount to reset:** AppShell increments `key` on every opening, so every opening starts with fresh state. This is the same pattern the existing add/edit modal uses.
- **Latest-closure ref** (`exportRef.current = handleExport`) lets the document-level Ctrl+Enter listener call the current handler without re-subscribing.
- **Yield before heavy synchronous work:** `nextPaint()` (`requestAnimationFrame` followed by `setTimeout`) lets the "Generating…" spinner paint before the synchronous PDF build blocks the thread.
- **Reuse of domain logic:** `selectInRange` delegates to `analytics.filterExpenses`, so search in the drawer means exactly what it means on the Expenses page.

### 3.6 Complexity

Moderate: about 1,400 lines over 11 code files, none over 265 lines. The only specialist code is `pdf.ts`, which needs knowledge of PDF object, xref and encoding rules, but it's isolated behind a small API (`text`, `rect`, `line`, `addPage`, `onPage`, `toBytes`). Everything else is ordinary React and TypeScript.

### 3.7 Error handling

- **Validation before export:** a start date after the end date, no categories selected, or an empty file name after sanitizing. Errors show inline next to the field (`aria-invalid`), and the Export button is disabled with a reason ("Nothing to export" or "Fix the highlighted options").
- **Generation failure:** `try/catch` in `handleExport` logs the error and shows an inline message in the drawer footer ("The file couldn't be generated… choose a different format"). The drawer stays open, so the user can retry. `finally` clears `busy`.
- **Success:** a toast ("Exported N expenses to <file>"), and the drawer closes.
- **Busy lock:** Escape, the backdrop, Close and Cancel are all disabled while generating.
- **PDF robustness:** unsupported characters become `?` instead of producing a broken file. Tabs and newlines in descriptions become spaces. A PDF with zero rows prints "No expenses match the selected filters." This path can't be reached from the UI because export is disabled at zero rows.

### 3.8 Security

- **CSV:** the same formula-injection escaping as `main`.
- **PDF injection:** user text is always written as a hex string (`<…>`), so a description containing `)`, `\` or PDF operators can't break out of the string. This is the correct approach for a hand-written writer.
- **File names:** `sanitizeFilename` strips `< > : " / \ | ? *` and control characters, collapses whitespace, trims leading and trailing dots, removes a typed extension, and caps the length at 120. Windows reserved names (`CON`, `NUL`, …) aren't rejected; this is minor, because browsers rename such downloads.
- **JSON** includes `id`, `createdAt` and `updatedAt`, which is more data than the CSV. That's fine for a local download.
- No network access and no new persisted state.

### 3.9 Performance

- Selection, summary and category counts are memoized on `[expenses, base]`, so every keystroke in search recomputes them in O(n). That's fine at localStorage scale.
- The preview caps rendering at 100 table rows and 12 raw rows. The summary still covers every row.
- PDF generation is synchronous on the main thread. Width measurement runs per string, and `fitText` makes O(log length) measurement calls per description. For a few thousand rows this is fast, but the UI can't be interrupted while it runs. A Web Worker would be the next step if the data grew.
- `summarize` runs `CATEGORIES.map(filter)`, which is 6 × n.

### 3.10 Extensibility and maintainability

- **Adding a format** means extending the `ExportFormat` union, adding a spec to `EXPORT_FORMATS` and adding its id to `EXPORT_FORMAT_ORDER`. No UI changes are needed.
- **Testability:** everything in `lib/export/` is pure and deterministic (`generatedAt` is injectable), so it's straightforward to unit test. No tests exist yet.
- **PDF limits:** one line of text per cell (no wrapping), US Letter only, standard fonts only. Supporting non-Latin text would mean embedding a font, which is a substantial job in a hand-written writer, or adding a library, which breaks the dependency rule.
- **Duplication:** `downloadBlob` copies the body of the `downloadCsv` it removes. This is fine because the original is deleted.
- **Behavior change:** the Expenses page loses its one-click CSV export, so the old workflow becomes "Export…", then "Export CSV".

### 3.11 Technical deep dive

- **How export works:** `openExport(preset)` mounts the drawer. The options (`format`, `from`, `to`, `categories`, `search`, `sort`, `filename`) produce `rows` through `selectForExport`. On submit, `buildExport` calls the chosen spec's `build({rows, options, summary, generatedAt})`, wraps the result in a `Blob` with the spec's MIME type, and `downloadBlob` triggers the download.
- **File generation:**
  - CSV: BOM plus `expensesToCsv` (`\r\n` line endings, escaped cells).
  - JSON: `{ meta: { app, schemaVersion: 1, generatedAt, filters, sort, count, total }, expenses: [...] }`, pretty-printed. The categories filter is written as `"all"` when every category is selected.
  - PDF: hand-assembled bytes (`%PDF-1.4`, catalog, pages, two Type1 fonts, an info object with a time-zone-correct `CreationDate`, one content stream per page, xref, trailer). Every character is in the 0–255 range, so string length equals byte length, which is what makes the `/Length` values and xref offsets correct.
- **User interaction:** a drawer in five numbered steps with a live summary and preview. Date presets (This month, Last month, Last 90 days, Year to date, All time) highlight when the range matches them. Category chips show the count in range. The file name is suggested, for example `ledgerly-expenses-2026-12-01-to-2026-12-21`. Ctrl+Enter or Cmd+Enter exports.
- **State management:** local `useState` in `ExportDrawer` (`base` options, `customFilename`, `busy`, `failure`). Everything else is derived. The global context only gains `openExport`.
- **Edge cases handled:** empty results, invalid range, no categories, illegal file name characters, a typed extension, long descriptions (truncated with an ellipsis), many pages (headers repeated, page X of Y), a zero count (average shows "—"), and unsupported glyphs (`?`).
- **Edge cases with gaps:**
  - The search label says "Description or amount contains", but `filterExpenses` also matches the category name.
  - Latin-1 accented characters get a flat width of 556 units, so their alignment and truncation are approximate.

---

## 4. Version 3: Share & export hub (cloud-style)

### 4.1 Files created or modified

| File | Status | Lines | Role |
|---|---|---|---|
| `src/app/export/page.tsx` | new | 629 | Hub page: status cards and five tabs (Templates, Connected apps, Automations, Shared links, Activity), with the tab in `?tab=` |
| `src/app/share/page.tsx` | new | 110 | Read-only share-link viewer; decodes the report from the URL fragment |
| `src/components/cloud/ExportComposer.tsx` | new | 372 | The "Share & export" modal: template and period, destination, details, live preview |
| `src/components/cloud/ScheduleDialog.tsx` | new | 306 | Automation editor and quick-start recipes |
| `src/components/cloud/ReportView.tsx` | new | 104 | Renders any `Report` (metrics, insights, tables) for previews and the share page |
| `src/components/cloud/ConnectPanel.tsx` | new | 87 | Simulated "authorize" screen, labelled Demo |
| `src/components/cloud/ShareResult.tsx` | new | 82 | Created link: copy, QR code, open, `mailto:`; `useCopy` hook |
| `src/components/cloud/bits.tsx` | new | 116 | `DestinationTile`, `DemoBadge`, SVG `QrCode`, `SyncBadge` |
| `src/hooks/useCloud.tsx` | new | 337 | `CloudProvider`: persistence, job runner, simulated job stages, scheduler, sync status |
| `src/lib/cloud/templates.ts` | new | 378 | Four report templates and their periods → format-independent `Report` |
| `src/lib/cloud/serialize.ts` | new | 119 | Report → CSV, TSV or JSON; backup JSON; file name slug; `downloadText` |
| `src/lib/cloud/share.ts` | new | 74 | Encode and decode the share payload (`deflate-raw` + base64url in the fragment) |
| `src/lib/cloud/qr.ts` | new | 278 | Hand-written QR encoder (byte mode, levels L and M, versions 1–40) |
| `src/lib/cloud/providers.ts` | new | 125 | Destination registry, scopes, job stages, email list validation |
| `src/lib/cloud/schedule.ts` | new | 59 | `nextRun`, `describeSchedule`, relative time formatting |
| `src/lib/cloud/storage.ts` | new | 34 | Load and save `ledgerly-cloud:v1` |
| `src/lib/cloud/types.ts` | new | 112 | `Report`, `ExportJob`, `Schedule`, `SharedLink`, `CloudState`, … |
| `src/components/AppShell.tsx` | modified | +26 | `openShare(preset?)`; "Share & export" nav item; `SyncBadge` in the sidebar and mobile header; renders `/share` with no nav |
| `src/components/Providers.tsx` | modified | +5 | Adds `CloudProvider` inside `ExpensesProvider` |
| `src/components/Modal.tsx` | modified | +7 | `size` prop (md, lg, xl) |
| `src/components/Icons.tsx` | modified | +32 | `CheckIcon`, `SpinnerIcon`, `CloudIcon`, `ShareIcon`, `ClockIcon` |
| `src/app/page.tsx` | modified | | "Share & export" button on the dashboard |
| `src/lib/csv.ts` | modified | | `escapeCell` exported as `escapeCsvCell` |
| `CLAUDE.md`, `README.md`, `Requirements.md` | modified | | Docs, including a clear "what's simulated" section |

The Expenses page is unchanged and keeps `main`'s one-click CSV.

### 4.2 Architecture overview

```
Providers: Toast → Expenses → CloudProvider (useCloud) → AppShell
                                   │
             ┌─────────────────────┼──────────────────────────────┐
             │ state: connections, schedules, links, history,     │
             │        lastBackup   (persisted: ledgerly-cloud:v1) │
             │ runExport(req) ── buildReport ── serialize ──┬─ download (real)
             │                                              ├─ share link (real): encodeSharePayload → /share#r=1.z.…
             │                                              └─ simulated job: timed stages → "done"
             │ scheduler: 30 s tick → due schedules → runExport(trigger:"schedule")
             │ sync: fingerprint(expenses) vs lastBackup → backed-up / pending / never
             └────────────────────────────────────────────────────┘
UI: /export (hub tabs) · ExportComposer (modal in AppShell) · ScheduleDialog · ConnectPanel
    /share (standalone viewer: decode fragment → ReportView, Download CSV, Print)
```

The central abstraction is a **format-independent `Report`**: `metrics`, `insights`, and `tables` with typed columns (`text`, `date`, `currency`, `number`, `percent`, `change`). Templates produce reports. Serializers, `ReportView` and share links consume them.

### 4.3 Key components and responsibilities

- **`CloudProvider` / `useCloud`** (`v3:src/hooks/useCloud.tsx`) is the single owner of export settings.
  - It hydrates from storage and marks jobs left "running" as failed ("Interrupted").
  - It saves on every state change.
  - It holds `runExport` (line 96), `connect`, `disconnect` (which pauses affected schedules), schedule CRUD, `runScheduleNow`, `removeLink`, `clearHistory`, the derived `activeJobs`, and `sync`.
- **Scheduler** (`useCloud.tsx:197–232`): a 30-second `setInterval` runs every enabled schedule whose `nextRunAt` has passed. It runs once right after hydration, which catches up on missed runs at launch. A `started` Set keyed by `id@nextRunAt@lastRunAt` prevents double runs from React StrictMode's double effects.
- **Templates** (`v3:src/lib/cloud/templates.ts`):
  - Monthly Summary: this or last month, change against the previous month, insights, top 5 purchases.
  - Category Analysis: 3 or 6 months, this year or all time; per-category stats and a monthly trend of up to 12 columns.
  - Tax Report: this or last calendar year; quarterly totals by category plus an itemized table.
  - Full Backup: every record, marked not shareable.
- **Share links** (`v3:src/lib/cloud/share.ts`): the JSON is compressed with `CompressionStream("deflate-raw")`, falling back to uncompressed, then base64url-encoded into `#r=1.z.<data>`. Decoding checks the version, decompresses, parses, and does a minimal shape check (`report.title` and a `tables` array).
- **`/share` page:** listens for `hashchange`, shows "loading", "error", "expired" or "ok", and offers "Download CSV" (re-serialized from the payload) and "Print / PDF" (`window.print()` with `print:hidden` chrome). `AppShell` returns early for `/share*` so viewers see no app navigation (`v3:src/components/AppShell.tsx:63`, after all hooks, so the hook order is safe).
- **`qr.ts`:** a complete QR encoder: Reed–Solomon over GF(2⁸), block interleaving, function patterns, format and version bits, zigzag placement, and penalty-based selection among the 8 masks. It omits penalty rule 3, which is allowed because any mask decodes. `QrCode` renders the matrix as a single SVG path and shows a friendly message when the URL is too long (it catches the `RangeError`).
- **`ExportComposer`:** template radio, period chips, eight destination tiles with connection dots, details per destination (format, target, email subject and message, link expiry, "Include itemized expenses"), and a live `ReportView` preview capped at 6 rows per table.

### 4.4 Libraries and dependencies

None added. It uses platform APIs: `CompressionStream` and `DecompressionStream`, `TextEncoder`, `btoa` and `atob`, `navigator.clipboard`, `Intl.RelativeTimeFormat`, `window.print`, and `mailto:`. The QR encoder is hand-written and its comments credit Project Nayuki's reference design.

### 4.5 Implementation patterns

- **Intermediate representation** (`Report`) decouples content from format and presentation.
- **Registries:** `TEMPLATES`, `DESTINATIONS`, `PROVIDER_SCOPES`.
- **Provider plus hook** for cross-page state, with refs (`expensesRef`, `stateRef`) so callbacks read the latest values without re-creating themselves.
- **A simulated job pipeline:** `setTimeout` chains patch `stage` and `progress`, which drive the progress bars in Activity.
- **Honest labelling:** every simulated path is marked with `DemoBadge` and toasts say "(demo)". `ConnectPanel` is deliberately styled as Ledgerly's own screen, not the provider's.
- **URL as state:** the hub tab is in `?tab=` (with a `Suspense` wrapper for `useSearchParams`), and the share payload is in the fragment.

### 4.6 Complexity

High: about 3,400 lines over 23 files.

- `export/page.tsx` (629 lines) holds seven components: five tabs plus status cards and helpers.
- `useCloud.tsx` mixes four concerns: persistence, job execution, scheduling and sync status.
- Two pieces need specialist knowledge to maintain: the QR encoder and the deflate-in-URL share format.
- About half the code exists to simulate features that do nothing: connections, simulated uploads and emails, retention settings, and automations to simulated destinations.

### 4.7 Error handling

- **Composer submit:** `try/catch` shows an "Export failed" toast. A disconnected provider produces a `failed` job with a message instead of an exception.
- **Share viewer:** a missing fragment, a wrong version, corrupt data, failed decompression and a missing title all map to readable messages. An expired link shows the expiry date.
- **QR too long:** handled in the UI.
- **Cloud storage:** a corrupt value resets to empty state. **Save failures are caught and only logged** (`useCloud.tsx:81–88`), so a full localStorage silently stops persisting settings.
- **Reload during a job:** the job is marked failed (interrupted).
- **Gaps:**
  - **Clipboard writes are unguarded** (`ShareResult.tsx:18`, `export/page.tsx:451`, `export/page.tsx:550`). On an insecure origin or a denied permission, the promise rejects unhandled, the button never shows "Copied", and the user gets no error.
  - **Payload validation is shallow.** A crafted or truncated payload whose rows are longer than its `columns` throws inside `ReportView` (`t.columns[j].kind`). It falls through to the generic error page instead of "This link is damaged".
  - Scheduled runs call `void runExport(...)` with no `catch`.

### 4.8 Security and privacy

- **Share links carry the data itself.** The fragment never reaches a server, so the UI's claim that "nothing was uploaded" is accurate for Ledgerly. But the link text *is* the report: wherever the link is pasted (email, Slack, chat logs, browser history and sync, clipboard managers), the financial data goes with it. Base64 plus deflate is encoding, not encryption.
- **Expiry is advisory only.** `/share` refuses to render an expired payload, but anyone holding the link can decode it with a few lines of code. The UI says links can't be revoked, but it doesn't say that expired links remain readable.
- **"Summary only" isn't summary-only for Monthly Summary.** Only tables flagged `itemized` are dropped (`share.ts`, `summaryOnly`). Monthly Summary's "Largest purchases" table (`templates.ts:157`) isn't flagged, and one insight names the largest purchase with its description (`templates.ts:139`). So item descriptions are shared even in the shortest link. The composer also hides the "Include itemized" checkbox for this template, because it has no itemized table.
- **Simulated backups are reported as real.** When a simulated Full Backup finishes, `runExport` sets `lastBackup` without checking `simulated` (`useCloud.tsx:183`). The sidebar then says "Backed up" and the hub says "All changes backed up", although no copy exists. Once a storage app is connected, "Back up now" also sends to that app instead of downloading (`export/page.tsx:120`). Someone could clear their browser data believing they have a backup. Confirmed in the browser with Dropbox.
- **Content spoofing:** anyone can craft a `/share#…` link that shows an arbitrary report under Ledgerly branding. React escapes all text, so there's no XSS, only spoofing.
- **CSV and TSV:** CSV escapes text cells and writes numbers raw, which is correct and prevents `'-55.2`. TSV ("Copy for Sheets") only replaces tabs and newlines and **doesn't neutralize formulas**: a description starting with `=` pastes as a formula. The risk is low because it's the user's own data, but it's inconsistent with the CSV policy.
- **Simulated sign-in** collects only an email or workspace name, stored locally. No credentials are requested.

### 4.9 Performance

- **The context value isn't memoized,** so every `useCloud` consumer (the sidebar `SyncBadge`, the hub, the composer) re-renders on every cloud state change.
- **Writes on every progress tick:** while a simulated job runs, `patchJob` fires about every 900 ms. Each tick re-renders those consumers *and* serializes the whole cloud state to localStorage (history up to 100 jobs, plus every link URL).
- **Unbounded link growth:** history is capped at 100, but **`links` isn't** (`useCloud.tsx:161`). A scheduled email of a shareable template creates a new share link on every run, so a daily automation adds about 365 links a year, each holding a full report URL. Combined with the silent save failure above, settings will eventually stop persisting with no visible error.
- **Report building:** `TemplatesTab` builds all four reports whenever expenses change. Category Analysis's trend is O(categories × months × n). Both are fine at localStorage scale.
- **QR encoding** of long URLs (up to version 40, 177×177 modules, 8 mask trials with penalty scoring) is the heaviest computation in the app. It's memoized per URL.
- **Timer ids** accumulate in `timers.current` and are never pruned. This is minor.
- **Compression** is async and native.

### 4.10 Extensibility and maintainability

- **Content:** a new template is a `Template` object, and a new file format is a branch in `serialize()`. The `Report` abstraction is a good reusable idea; it would also make a good input for v2's PDF writer.
- **Real cloud integrations can't be built by extending this code.** Real OAuth, token storage, uploads, email sending and background scheduling need a backend, which the project's client-only architecture and Requirements §6 rule out. The simulated layer is a UI prototype that would have to be replaced, not built upon. Automations run only while a tab is open.
- **Multi-tab behavior:** `useCloud` has no `storage` event listener (unlike `useExpenses`). With two tabs open, **both run due schedules**, and each saves its whole state, so the last write wins. For example, a link created in tab A can disappear when tab B saves.
- **Conventions:**
  - The hub adds four page-level modals (`export/page.tsx:233, 318, 422, 504`), but `CLAUDE.md` says "Don't add per-page modals".
  - The composer is built on `Modal`, which has no focus trap, unlike v2's `Drawer`.
  - It adds a second storage owner, which the branch documents.
- **Documentation accuracy:**
  - README lists automations under "What's real". The scheduler is real, but every schedule destination (email and the five apps) is simulated, so an automation's only real effect is creating share links.
  - Full Backup JSON is called "restorable" and "ready to restore", but the app has no import feature (Requirements §6 excludes CSV import).
  - An email for a Full Backup offers a `mailto:` body saying the file "is attached", which `mailto:` can't do.
- **Mobile:** "Share & export" isn't in the bottom nav (`NAV.slice(1, 2)`). It's reachable through the header cloud badge and the dashboard button, which is disabled when there are no expenses.
- **Verification:** the branch has now been run in headless Chrome (§4.12), although its `CLAUDE.md` still says it hasn't been opened in a browser. No QR code has been scanned with a phone.

### 4.11 Technical deep dive

- **How export works:** `openShare(preset)` opens `ExportComposer`. Choosing a template and period runs `buildReport(expenses, templateId, periodId)` for the preview. Submit calls `useCloud.runExport`:
  1. Build the `Report`, serialize it (CSV, JSON, or raw-records JSON for Full Backup), and slug the file name, for example `ledgerly-monthly-summary-december-2026.csv`.
  2. For link or email with a shareable template, encode the share payload (summary-only unless items are included) with an expiry, and add the `SharedLink`.
  3. Create an `ExportJob`. If the provider is disconnected, the job fails. A real destination (`download`, `link`) completes immediately, and a download is triggered synchronously, still within the click's user activation. A simulated destination stays `running`, and timers move it through `jobStages` to `done`, updating `lastSyncAt` and, for backups, `lastBackup`.
  4. Prepend the job to history (capped at 100).
- **File generation:**
  - CSV: header lines (title, period, generated time), then for each table its title, the column labels, the rows and the footer, with `\r\n` line endings and a BOM.
  - JSON: `{app, schemaVersion, report}`, with table rows as label-keyed objects; Full Backup is `{app, schemaVersion, exportedAt, expenses}`.
  - TSV for the clipboard.
  - The share link is a deflated JSON payload in the fragment.
  - The QR code is an SVG path.
  - A PDF is only available through printing the share page.
- **User interaction:** template cards with preview modals; a composer with 8 destination tiles; connect flows (a 1.2-second fake authorization); an automation editor with recipes, a natural-language summary and the next-run time; status cards (backup state, connections, next automation); an activity feed with progress bars; the share page with Download CSV and Print.
- **State management:** a global `CloudProvider` (React context plus `useState`, persisted as one JSON blob), with refs for the latest values inside timers and callbacks. Local `useState` in the composer and dialogs. URL state for the tab and the share payload. A derived `sync` status compares a fingerprint of the expenses (`count|sum|max(updatedAt)`) with the one saved at the last Full Backup.
- **Edge cases handled:**
  - Empty periods ("No expenses in this period.").
  - A previous month of zero (the percentage change is `null`, not infinity).
  - January's previous month.
  - Category Analysis's trend capped at the last 12 months.
  - Weekly and monthly next-run calculations (day of month limited to 1–28, avoiding month-end overflow).
  - Re-enabling a paused schedule starts from now, so it doesn't fire immediately.
  - Disconnecting an app pauses its schedules.
  - Interrupted jobs.
  - Full Backup blocked from links.
  - QR overflow.
  - Browsers without `deflate-raw` fall back to uncompressed.
- **Edge cases not handled:**
  - Multiple tabs.
  - Storage quota.
  - Clipboard denial.
  - Malformed but well-encoded payloads.
  - `mailto:` length limits for long links: some mail clients truncate very long `mailto:` URLs, which yields "This link is damaged".

### 4.12 Browser run (2026-12-22)

A production build of v3 was run in headless Chrome with the app's sample data. There were no page errors.

**Confirmed working**

- **Share links:** create, copy, and open in a separate browser session with no app data. Opening one made no requests to other sites. An expired link and a cut-off link each showed the right message, and a removed link still opened, as the UI says.
- **QR codes:** `encodeQr` matched the `qrcode` npm package module for module at 10 lengths from 5 to 2,424 characters. ZXing decoded the code from a screenshot of the app, and decoded test codes at both on-screen sizes (240 and 300 px) and four display scales. jsQR failed on version 23 codes, but it failed on the reference library's too, so that is a decoder problem.
- **Files:** the shared report's CSV and the Full Backup JSON (149 records) had the expected contents.
- **Simulated jobs:** Dropbox, Google Sheets and email jobs ran to completion. "Copy for Sheets" and "Open in mail app" produced correct output.
- **Automations:** create, "Run now", catching up on a missed run at launch, being interrupted by a reload, and pausing when the app is disconnected.
- **Layout:** the hub has no horizontal overflow at phone width (390 px).

**New problems found**

- Simulated backups are reported as real (§4.8). This is the most serious v3 issue.
- Email links created by automations never expire, because `runSchedule` passes no `expiresInDays`. Links made in the composer default to 7 days.
- Just after a backup, the status reads "Last backup in a moment". `useNow` refreshes only every 30 seconds, so a recent time can look like the future.
- The composer's preview cuts off amounts, for example "$989…" (`ReportView.tsx:19`).
- Tax Report defaults to "Last year", so it looks empty for anyone who started this year.

**Also confirmed:** Monthly Summary links described as "summary only" show the "Largest purchases" table to the recipient (§4.8).

**Still not tested:** scanning with a phone, printing, opening the CSV in a spreadsheet app, two tabs open at once, a full localStorage, denied clipboard access, malformed payloads, Firefox, Safari, and real mobile devices.

---

## 5. Cross-cutting comparison

### 5.1 How the export is produced

| | v1 | v2 | v3 |
|---|---|---|---|
| Row source | All expenses | `filterExpenses` with drawer options, then `sortExpenses` | Template-specific `inRange` with a fixed period |
| Shape | Flat rows | Flat rows, plus a summary for JSON and PDF | Report: metrics, insights, several tables |
| Serializer | `expensesToCsv` | Per-format `build(ctx)` in a registry | `serialize()` switch over the Report |
| Download helper | `downloadCsv` (main) | `downloadBlob` (new; `downloadCsv` removed) | `downloadText` (new; `downloadCsv` kept for the Expenses page) |
| Runs on | Click, synchronously | Click, after `nextPaint`, synchronously | Click (async when a link is created); scheduler tick |

### 5.2 Merge and combination hazards

All three branches change the same places, so combining any two will conflict:

- **Dashboard header** (`src/app/page.tsx`): each branch replaces the "Add expense" button block with its own two-button group.
- **`src/lib/csv.ts`:** v1 reorders the columns, v2 deletes `downloadCsv`, and v3 renames and exports `escapeCell` as `escapeCsvCell`.
- **`src/components/Icons.tsx`:** v2 and v3 both add `CheckIcon` and `SpinnerIcon` (identical code, but a textual conflict).
- **`AppShell` context:** v2 adds `openExport`, v3 adds `openShare`, and v3 also adds a nav item, a sync badge and an early return for `/share`.
- **CSV columns:** v1 uses Date, Category, Amount, Description. v2, v3 and `main` use Date, Category, Description, Amount. Pick one before combining.

### 5.3 Fit with the project's rules (CLAUDE.md)

| Rule | v1 | v2 | v3 |
|---|---|---|---|
| Runtime deps limited to next, react, react-dom | ✅ | ✅ | ✅ |
| Shared modals live in AppShell, no per-page modals | ✅ | ✅ (drawer in AppShell) | ⚠️ composer in AppShell, but 4 page-level modals in `/export` |
| `lib/` is pure, without React | ✅ | ✅ | ✅ |
| `useExpenses` is the only storage owner | ✅ | ✅ | ⚠️ adds `useCloud`, documented as a deliberate second owner |
| Docs updated on the branch | ✅ | ✅ | ✅ |
| Client-only, no backend (Requirements §6) | ✅ | ✅ | ✅ in code; the feature *concept* (cloud apps, email, automations) needs a backend to be real |

### 5.4 Issues found, by severity

| # | Version | Issue | Where |
|---|---|---|---|
| 1 | v3 | Simulated backups set the status to "Backed up" although no copy exists, which could lead to data loss. Confirmed in the browser. | `useCloud.tsx:183`, `export/page.tsx:120` |
| 2 | v3 | `links` grows without limit (scheduled emails add one per run), and save failures are swallowed, so settings can silently stop persisting | `useCloud.tsx:81–88, 161` |
| 3 | v3 | Two open tabs both run due automations and overwrite each other's settings (no `storage` listener) | `useCloud.tsx` |
| 4 | v3 | "Summary only" Monthly Summary links still include purchase descriptions (top-5 table and an insight). Confirmed in the browser. | `templates.ts:139, 157`; `share.ts` `summaryOnly` |
| 5 | v3 | Share-link expiry isn't enforceable; expired links stay decodable, and the UI doesn't say so | `share.ts`, `/share` |
| 6 | v3 | Unhandled clipboard rejections; no failure feedback | `ShareResult.tsx:18`, `export/page.tsx:451, 550` |
| 7 | v3 | Shallow payload validation: malformed tables crash `ReportView` instead of showing a friendly error | `share.ts:52–65` |
| 8 | v3 | Whole cloud state written to localStorage about every 900 ms while jobs run; unmemoized context re-renders all consumers | `useCloud.tsx` |
| 9 | v3 | Docs overstate what's real (automations, "restorable" backup, "is attached" email body) | README, `serialize.ts`, `ExportComposer.tsx:95` |
| 10 | v1 | Dashboard export has no error handling or success toast, unlike the Expenses page | `v1:src/app/page.tsx` |
| 11 | v1 | Column reorder silently changes the existing Expenses page CSV too | `v1:src/lib/csv.ts` |
| 12 | v3 | TSV "Copy for Sheets" doesn't neutralize formulas (CSV does) | `serialize.ts:54` |
| 13 | v2 | Search label omits that category names also match; Latin-1 glyph widths are approximate in the PDF | `ExportOptionsPanel.tsx`, `pdf.ts` |
| 14 | v2 | PDF generation is synchronous on the main thread (fine now; would need a Web Worker for large data) | `ExportDrawer.tsx:63` |
| 15 | v3 | Email links created by automations never expire | `useCloud.tsx` `runSchedule` |
| 16 | v3 | Display glitches: "Last backup in a moment" for past times; amounts cut off in the composer preview | `schedule.ts:44`, `ReportView.tsx:19` |

No correctness bugs that break the main flow were found in v1 or v2. In v3, the main flows work in Chrome, but issue 1 makes the backup status wrong.

The earlier issue "v3 was never run in a browser" is resolved, apart from the gaps listed in §4.12.

---

## 6. Assessment for the decision

- **v1** is the lowest-risk option and does what a "one-button export" needs. It adds almost nothing, but it needs a `try/catch` and toast, and the column-order change should be a conscious decision.
- **v2** is the strongest foundation for **export as a feature**. It's well layered, the registry makes formats pluggable, its pure logic is testable, it follows every project convention, it's been checked in Firefox, and its `Drawer` is a better dialog primitive than the existing `Modal`. Its main liability is owning a hand-written PDF writer that only handles Latin text.
- **v3** contains two genuinely valuable, *real* ideas: **report templates** (the `Report` abstraction) and **serverless share links with QR codes**. Most of its code, however, simulates integrations that a client-only app can't deliver, and it carries the most open issues (§5.4, items 1–9). The browser run showed that the two real ideas work, including QR codes that decode correctly. It also showed that the simulated layer isn't harmless: a demo backup is reported as a real one.
- **If combining:**
  - Keep v2's drawer, registry and selection model as the base.
  - Port v3's `templates.ts` and `Report` as an additional "report" mode (v2's PDF writer could render a `Report`).
  - Optionally port v3's share links and QR code, after fixing items 4, 6 and 7 and making the limits of link expiry (item 5) clear in the UI.
  - Leave out the simulated connections, email and automations unless the demo specifically needs them. If they stay, fix item 1 first.
  - Resolve the hazards in §5.2 first, starting with the CSV column order.
