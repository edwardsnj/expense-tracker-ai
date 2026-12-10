# CLAUDE.md

Ledgerly: a client-only expense tracker. Next.js 14 App Router, TypeScript (strict), Tailwind 3. Data lives in `localStorage`; there is no backend. What the app does is in [Requirements.md](Requirements.md); how to run it is in [README.md](README.md).

## Current status (as of 2026-12-10)

- **Purpose:** a demo project for a course, not a maintained product. The README says so; keep that notice.
- **Features:** everything in [Requirements.md](Requirements.md) §3 is implemented.
- **Build:** `npm run build` passes with no errors or warnings. Production smoke test: `/`, `/expenses`, `/export` and `/share` return 200, and unknown routes return 404.
- **Browser testing:** the app has been tried by hand in Firefox. That found serif text in the filter dropdown menus; the fix has been confirmed in Firefox (see "Fonts" below). The Share & export hub, composer and `/share` viewer have **not** been tried in a browser yet, and no QR code has been scanned with a phone. Their logic was tested in Node: templates, CSV/JSON, share-link round trips, and QR Reed–Solomon output and format/version bits against reference values. The app hasn't been tested in Chrome, Safari, or on mobile devices. There are no automated tests.
- **This branch:** `feature-data-export-v3`, version 3 of three alternative export implementations (v1 simple, v2 advanced local, v3 cloud-style). Each branches from `main`; none is merged. This one adds the Share & export hub (`/export`, `/share`); the Expenses page keeps `main`'s plain CSV export.
- **Repository:** public at https://github.com/edwardsnj/expense-tracker-ai. Branch `main` tracks `origin/main`; the three `feature-data-export-v*` branches are pushed and track their remotes. Pushes authenticate through the GitHub CLI (`gh auth setup-git`).
- **Line endings:** `.gitattributes` forces LF for all text files.
- **Open items:**
  - The README's course notice doesn't name the course yet.
  - Commits use the author email `edwardsnj@gmail.com`, which is public in this repo; the owner may switch to a GitHub `noreply` address.

## Commands

- `npm run dev`: dev server on http://localhost:3000
- `npm run build`: type-check, lint, and production build. Run it after changes; it must stay free of errors **and** warnings.
- `npm run lint`: lint only.
- There is no test suite.

## Environment gotchas (Windows)

- If `node`/`npm` aren't found in a shell that opened before Node was installed, refresh PATH first:
  `$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")`
- The first build needs internet: `next/font/google` downloads Inter at build time.

## Architecture

- `src/app/`: routes `/` (dashboard) and `/expenses`, plus `error.tsx` and `not-found.tsx`. Both pages are `"use client"` because everything depends on `localStorage`.
- `src/components/Providers.tsx` nests the providers: `ToastProvider` → `ExpensesProvider` → `AppShell`. `layout.tsx` stays a server component (it exports `metadata`/`viewport`).
- `src/components/AppShell.tsx` owns the navigation, **the single add/edit modal and the Share & export composer**. Open them from any page with `useExpenseModal()` (`openAdd()`, `openEdit(expense)`, `openShare(preset?)`). Don't add per-page modals. It renders `/share` bare (no nav), because people opening a share link don't have the app's data.
- `src/hooks/useExpenses.tsx` is the only place that reads or writes expense storage. Components call its CRUD methods and never touch `localStorage` directly. `src/hooks/useCloud.tsx` (inside `ExpensesProvider`) is the only place for export settings: connections, automations, shared links and history.
- `src/lib/` is pure logic with no React: `analytics.ts` (filter/sort/totals), `format.ts` (currency and dates), `csv.ts`, `storage.ts`, `sampleData.ts`, `types.ts`, `categories.ts`, and `cloud/` (see "Share & export" below).

## Non-obvious decisions

### Dates
- Dates are stored as `YYYY-MM-DD` **strings**, never `Date` objects or ISO timestamps.
- Always parse with `parseLocalDate()` from `lib/format.ts`. `new Date("2026-12-08")` parses as UTC and shows the previous day in US timezones.
- Range filtering and date sorting compare the strings directly (`e.date < filters.from`). This works only because the format is zero-padded `YYYY-MM-DD`.

### Persistence
- The storage key is `expense-tracker:v1:expenses`. Bump `v1` and write a migration if the `Expense` shape changes. `loadExpenses()` silently drops records that fail `isExpense()`.
- `skipNextSave` in `useExpenses` prevents a race: without it, the save effect runs in the same render as hydration and overwrites stored data with `[]`. It also skips re-saving data just received from another tab's `storage` event. Don't remove it or replace it with a "hydrated" flag.
- `deleteExpense` reads from `expensesRef` so it can return the removed expense synchronously; Undo depends on that.

### Charts and colors
- The charts are hand-written SVG/CSS (`MonthlyChart`, `CategoryChart`), on purpose: there is no chart library. Keep runtime dependencies to `next`, `react`, `react-dom`.
- Category colors in `lib/categories.ts` are slots 1–6, in fixed order, of a palette validated for colorblind readers. Don't pick new hues by eye. Labels and values use text colors, never the series color.
- `MonthlyChart` is single-series, so it uses one color (`#257de0`). The top corners are rounded and the bottom is square on the baseline, with hit areas larger than the bars.

### Fonts
- Inter is loaded with `next/font` as the CSS variable `--font-inter` (on `<html>`). Tailwind's `font-sans` is `var(--font-inter)` followed by the default system sans-serif stack, and `<body>` uses `font-sans`.
- Don't switch back to `inter.className`. That stack contains only web fonts, and Firefox draws `<select>` dropdowns outside the page, where web fonts don't load, so the menu items fell back to serif. `globals.css` also makes `select`/`option`/`optgroup` inherit the font.

### UI conventions
- Shared classes are defined in `globals.css` under `@layer components`: `.card`, `.input`, `.label`, `.error-text`, `.btn-primary`, `.btn-secondary`, `.btn-danger`. Reuse them rather than repeating long Tailwind strings.
- `Modal` focuses the first `[data-autofocus]`, input, select, or textarea when it opens. It keeps `onClose` in a ref so parents can pass inline callbacks without re-triggering the effect.
- Deleting a single expense uses an Undo toast (`useDeleteWithUndo`), not a confirmation dialog. Only "Delete all" asks for confirmation.
- `ExpenseList` is given a `key` built from the filters and sort on `/expenses`, so "Show more" pagination resets when either changes.
- The mobile bottom nav is fixed, so `<main>` has `pb-28` and toasts sit at `bottom-20` on small screens.

### Validation and export
- The form's validation rules are in `validate()` in `ExpenseForm.tsx`. The amount input strips everything except digits and `.`, and the regex allows at most 2 decimal places.
- CSV export writes a UTF-8 byte-order mark (for Excel) and prefixes cells that start with `= + - @` with `'` to block formula injection. Export uses the **filtered and sorted** list, not all expenses.

### Share & export
- Routes: `/export` (hub with tabs; the tab is in `?tab=`, so the page wraps `useSearchParams` in `Suspense`) and `/share` (read-only viewer for share links).
- **Simulated vs real.** Connected apps (`google-sheets`, `google-drive`, `dropbox`, `onedrive`, `slack`) and email are simulated: `useCloud.runExport` walks them through timed stages (`jobStages`) and sends nothing. Downloads, share links, QR codes, Copy for Sheets (TSV), `mailto:` and printing are real. The UI marks simulated things with `DemoBadge`; keep that labelling honest, and never style a connect screen as a provider's own sign-in page.
- Templates in `lib/cloud/templates.ts` build a format-independent `Report` (metrics, insights, tables); `serialize.ts` turns it into CSV, TSV or JSON. A Full Backup as JSON is the raw `Expense[]`, so it can be restored. In CSV, numbers are written raw and only text cells go through `escapeCsvCell` (otherwise negatives get a `'`).
- **Share links** (`share.ts`) put the report, compressed with `CompressionStream("deflate-raw")`, in the URL fragment: `/share#r=1.z.<base64url>`. Fragments never reach a server. Consequences to keep in the UI copy: a link can't be revoked (Remove only hides it from the list), and expiry is enforced by the viewer when the link is opened. Full backups aren't shareable. "Summary only" drops tables marked `itemized`.
- `qr.ts` is a hand-written QR encoder (byte mode, levels L/M, versions 1–40, after Project Nayuki's reference design). Its Reed–Solomon output and format/version bits were checked against published reference values; scanning with a phone is the real test. Link QR codes use level L to stay scannable.
- **Automations** run only while the app is open: a 30-second tick in `useCloud` runs due schedules, and a run missed while the app was closed happens once at the next launch. Re-enabling a paused schedule starts from now. Disconnecting an app pauses the automations that use it. Jobs still "running" at reload are marked failed (interrupted).
- Settings live under `ledgerly-cloud:v1`, which deliberately doesn't start with `expense-tracker:`, the prefix `useExpenses` reloads on. History is capped at 100 entries.
- The sync badge compares a fingerprint of the expenses (count, total, latest `updatedAt`) with the one saved at the last Full Backup, to show "Changes not backed up".

### Dependencies
- Versions are pinned exactly. `next` and `eslint-config-next` are at 14.2.35, upgraded from 14.2.18 for a security advisory; keep the two in sync.
- Stay on Next 14 unless asked: the brief requires it.
