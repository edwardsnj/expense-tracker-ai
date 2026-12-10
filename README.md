# Ledgerly — Expense Tracker

> **Demo project for a course.** This app was built as a teaching example. It is not a maintained product, and it isn't intended for production use: there are no user accounts or backend, and all data stays in your browser.

A personal expense tracker built with Next.js 14 (App Router), TypeScript and Tailwind CSS. Data is stored in your browser's `localStorage`.

## Running it

Requires **Node.js 18.17+** (20 LTS recommended) — https://nodejs.org

```bash
npm install
npm run dev          # http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

## Features

- **Dashboard** — total spending, this month (with % change vs last month), daily average, top category; a 6‑month spending bar chart; category breakdown (this month / all time); recent expenses.
- **Expenses page** — search, category filter, date range (with presets: This month, Last month, Last 30 days, This year), sorting, running total of the filtered set.
- **Add / edit** in a modal form with validation (amount > 0 with ≤ 2 decimals, no future dates, required description ≤ 120 chars).
- **Delete** with an *Undo* toast; *Delete all* with a confirmation dialog.
- **Export drawer** (dashboard and Expenses page): CSV, JSON or PDF report, with date‑range presets, category and text filters, sort order, custom filename, a live summary and a preview of exactly what will be exported. CSV is Excel‑friendly and formula‑injection safe.
- Loading skeletons, toasts, error banners for storage failures, responsive layout (sidebar on desktop, bottom nav on mobile), syncing across open tabs.

## Project structure

```
src/
  app/            layout, dashboard (page.tsx), expenses/page.tsx, error & 404 pages
  components/     AppShell (nav, add/edit modal, export drawer), ExpenseForm, ExpenseList,
                  ExpenseFilters, SummaryCards, MonthlyChart, CategoryChart, Modal, Drawer,
                  ConfirmDialog, …
  components/export/  ExportDrawer, ExportOptionsPanel, ExportPreview
  hooks/          useExpenses (state + localStorage), useToast, useDeleteWithUndo
  lib/            types, formatting, analytics, CSV, storage, sample data
  lib/export/     export formats (CSV, JSON, hand-written PDF), selection and validation
```

## Notes

- Data lives only in the current browser profile. Clearing site data deletes it — export a CSV or JSON file for backup.
- Currency is USD (`src/lib/format.ts`); categories are defined in `src/lib/types.ts`.
