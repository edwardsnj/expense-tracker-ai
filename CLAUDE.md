# CLAUDE.md

Ledgerly: a client-only expense tracker. Next.js 14 App Router, TypeScript (strict), Tailwind 3. Data lives in `localStorage`; there is no backend. What the app does is in [Requirements.md](Requirements.md); how to run it is in [README.md](README.md).

## Current status (as of 2026-12-08)

- **Purpose:** a demo project for a course, not a maintained product. The README says so; keep that notice.
- **Features:** everything in [Requirements.md](Requirements.md) §3 is implemented.
- **Build:** `npm run build` passes with no errors or warnings. Production smoke test: `/` and `/expenses` return 200, and unknown routes return 404.
- **Browser testing:** the app has been tried by hand in Firefox. That found serif text in the filter dropdown menus; the fix has been confirmed in Firefox (see "Fonts" below). It hasn't been tested in Chrome, Safari, or on mobile devices. There are no automated tests.
- **Repository:** public at https://github.com/edwardsnj/expense-tracker-ai. Branch `main` tracks `origin/main`, and pushes authenticate through the GitHub CLI (`gh auth setup-git`).
- **Line endings:** `.gitattributes` forces LF for all text files.
- **Open items:**
  - The README's course notice doesn't name the course yet.
  - Commits use the author email `edwardsnj@gmail.com`, which is public in this repo; the owner may switch to a GitHub `noreply` address.

## Commands

- `npm run dev`: dev server on http://localhost:3000
- `npm run build`: type-check, lint, and production build. Run it after changes; it must stay free of errors **and** warnings.
- `npm run lint`: lint only.
- There is no test suite.

## Workflow

- **Make every major change on a new feature branch, never directly on `main`.** Major means a new feature, a refactor, a dependency upgrade, or anything that changes behavior across several files. Branch from an up-to-date `main` with a clean working tree, and name it `feature-<short-description>` (for example `feature-data-export-v1`). If it's unclear whether a change is major, ask.
- Commit on the feature branch. Before each commit, run `npm run build` (no errors or warnings), and update README.md, Requirements.md and this file on that branch to match the change.
- Push, open a pull request or merge into `main` only when the owner asks.

## Environment gotchas (Windows)

- If `node`/`npm` aren't found in a shell that opened before Node was installed, refresh PATH first:
  `$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")`
- The first build needs internet: `next/font/google` downloads Inter at build time.

## Architecture

- `src/app/`: routes `/` (dashboard) and `/expenses`, plus `error.tsx` and `not-found.tsx`. Both pages are `"use client"` because everything depends on `localStorage`.
- `src/components/Providers.tsx` nests the providers: `ToastProvider` → `ExpensesProvider` → `AppShell`. `layout.tsx` stays a server component (it exports `metadata`/`viewport`).
- `src/components/AppShell.tsx` owns the navigation **and the single add/edit modal**. Open it from any page with `useExpenseModal()` (`openAdd()`, `openEdit(expense)`). Don't add per-page modals.
- `src/hooks/useExpenses.tsx` is the only place that reads or writes storage. Components call its CRUD methods and never touch `localStorage` directly.
- `src/lib/` is pure logic with no React: `analytics.ts` (filter/sort/totals), `format.ts` (currency and dates), `csv.ts`, `storage.ts`, `sampleData.ts`, `types.ts`, `categories.ts`.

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

### Dependencies
- Versions are pinned exactly. `next` and `eslint-config-next` are at 14.2.35, upgraded from 14.2.18 for a security advisory; keep the two in sync.
- Stay on Next 14 unless asked: the brief requires it.
