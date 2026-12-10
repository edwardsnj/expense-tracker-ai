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
- **CSV export** of whatever is currently filtered (Excel‑friendly, formula‑injection safe).
- **Share & export hub** (`/export`, and "Share & export" on the dashboard): report templates (Monthly Summary, Category Analysis, Tax Report, Full Backup), share links with QR codes, automations (scheduled exports), connected apps, and an activity history. Cloud services are **simulated** (see below).
- Loading skeletons, toasts, error banners for storage failures, responsive layout (sidebar on desktop, bottom nav on mobile), syncing across open tabs.

## Project structure

```
src/
  app/            layout, dashboard (page.tsx), expenses/page.tsx, export/page.tsx (Share & export hub),
                  share/page.tsx (read-only share-link viewer), error & 404 pages
  components/     AppShell (nav, add/edit modal, Share & export composer), ExpenseForm, ExpenseList, ExpenseFilters,
                  SummaryCards, MonthlyChart, CategoryChart, Modal, ConfirmDialog, …
  components/cloud/  ExportComposer, ReportView, ShareResult, ScheduleDialog, ConnectPanel, QR code, sync badge
  hooks/          useExpenses (state + localStorage), useCloud (export settings, jobs, scheduler), useToast,
                  useDeleteWithUndo
  lib/            types, formatting, analytics, CSV, storage, sample data
  lib/cloud/      export templates, serializers, share links, QR encoder, schedules
```

## Notes

- Data lives only in the current browser profile. Clearing site data deletes it — export a CSV, or a Full Backup as JSON, for backup.
- **What's simulated:** connecting Google Sheets, Google Drive, Dropbox, OneDrive and Slack, sending email, and uploads. These run as demo background jobs and send nothing anywhere. **What's real:** downloads, share links (the report is compressed into the URL fragment, so no server is involved), QR codes, "Copy for Sheets" (tab-separated text for pasting), "Open in mail app" (`mailto:`), printing a shared report, and automations, which run while the app is open in a tab and catch up on a missed run at the next launch.
- Currency is USD (`src/lib/format.ts`); categories are defined in `src/lib/types.ts`.
