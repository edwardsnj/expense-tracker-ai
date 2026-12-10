# Requirements — Ledgerly Expense Tracker

The requirements this app meets, as currently implemented. Items marked *(added)* go beyond the original brief.

## 1. Overview

A personal expense tracking web app for managing day-to-day spending. It runs entirely in the browser; data is stored in `localStorage` and never leaves the device.

## 2. Data model

Each expense has:

| Field | Rules |
|---|---|
| `date` | Local calendar date, `YYYY-MM-DD` |
| `amount` | Positive number, USD, rounded to 2 decimals |
| `category` | One of: Food, Transportation, Entertainment, Shopping, Bills, Other |
| `description` | Required, trimmed, 1–120 characters |
| `id`, `createdAt`, `updatedAt` | Generated automatically |

## 3. Functional requirements

### 3.1 Add and edit expenses
- Add and edit use the same form, shown in a modal (a bottom sheet on mobile).
- The form can be opened from the sidebar (desktop), the floating + button (mobile), page headers, and empty states.
- Date is chosen with the browser's native date picker and defaults to today.
- Validation (errors appear when a field loses focus or on submit):
  - Amount: required, positive, at most 2 decimal places, under $1,000,000.
  - Date: required, valid, not in the future, not before Jan 1, 2000.
  - Category: must be one of the six categories.
  - Description: required, at most 120 characters, with a live character counter.
- Saving shows a confirmation toast.

### 3.2 Delete expenses
- Each expense can be deleted from the list; a toast offers **Undo** for 6 seconds.
- *(added)* **Delete all expenses**, behind a confirmation dialog that suggests exporting first.

### 3.3 Expense list (Expenses page)
- Table layout on desktop; card layout with category icons on mobile.
- Columns: date, description, category (colored badge), amount, edit/delete actions.
- Shows 50 rows at a time with a **Show more** button.
- Shows "Showing X of Y expenses" and the total of the filtered set.

### 3.4 Search, filter, and sort
- Free-text search across description, category, and amount.
- Category filter (All or a single category).
- Date range with From / To inputs, plus presets: This month, Last month, Last 30 days, This year.
- A warning appears when From is after To.
- *(added)* Sort by newest, oldest, highest amount, or lowest amount.
- **Clear filters** resets search, category, and date range.

### 3.5 Dashboard
- Summary cards:
  - **Total spending** (all time) and the number of expenses.
  - **This month**, with % change versus last month.
  - *(added)* **Daily average** for the current month so far.
  - **Top category** (all time), with its total and share.
- **Monthly spending** bar chart for the last 6 months, with hover tooltips.
- **By category** chart: horizontal bars with amount and share, a toggle between This month and All time, and hover tooltips (count and average).
- **Recent expenses**: the latest 6, with edit/delete and a link to the full list.

### 3.6 Export
- **Export CSV** downloads the currently filtered and sorted expenses as `expenses-YYYY-MM-DD.csv`.
- Columns: Date, Category, Description, Amount.
- UTF-8 with a byte-order mark so Excel opens it correctly; cells are escaped against spreadsheet formula injection.
- *(added)* **Share & export** (`/export`; "Share & export" on the dashboard):
  - **Templates:** Monthly Summary (this or last month, vs the previous month, insights, largest purchases), Category Analysis (per-category stats and a monthly trend), Tax Report (quarterly totals by category plus itemized list, for a calendar year), Full Backup (all records). Each has a live preview.
  - **Destinations:** Download (CSV or JSON), Share link, Email, Google Sheets, Google Drive, Dropbox, OneDrive, Slack. Email and the five apps are simulated and labelled "Demo"; downloads and share links are real.
  - **Share links:** a read-only snapshot at `/share`, carried entirely in the URL fragment; optional expiry (1, 7, 30 days or never); summary-only or with itemized rows; QR code; copy, open and email actions.
  - **Connected apps:** simulated connect/disconnect, with account and last-sync time.
  - **Automations:** daily, weekly or monthly runs of a template to email or an app, with time, day, format and retention; quick-start recipes; pause, run now, edit, delete. They run while the app is open and catch up on one missed run at launch.
  - **Activity:** every export with status, live progress for background jobs, size and record count; Copy for Sheets and Open in mail app where relevant.
  - **Sync status:** sidebar and mobile-header indicator showing whether expenses changed since the last Full Backup.

### 3.7 Persistence
- All expenses are saved to `localStorage` (key `expense-tracker:v1:expenses`) on every change.
- Stored data is validated on load; invalid records are skipped.
- *(added)* Changes in one browser tab appear in other open tabs.
- *(added)* Share & export settings (connected apps, automations, shared links, history) are saved separately under `ledgerly-cloud:v1`.

### 3.8 Onboarding *(added)*
- An empty dashboard offers **Load sample data**, which generates about 5 months of realistic sample expenses.

## 4. User experience and design
- Clean, professional look: indigo brand color, slate neutrals, Inter font.
- Navigation: a sidebar on desktop (Dashboard, Expenses, Share & export, plus a backup-status indicator); a bottom bar with Dashboard, a raised + button, and Expenses on mobile, with the backup-status icon in the mobile header linking to Share & export.
- Category colors come from a palette checked for colorblind accessibility and are used consistently in badges and charts.
- Visual feedback: toasts for success, error, and info; hover states; disabled and saving states on buttons.
- Loading states: skeleton placeholders while data loads from storage.
- Error handling:
  - A banner if stored data can't be read or storage is full or disabled.
  - An error page with **Try again** for unexpected errors.
  - A 404 page for unknown routes.
- Accessibility: labelled inputs, `aria-invalid` on fields with errors, dialogs that close with Escape and manage focus, keyboard-focusable chart rows.
- Responsive from phone width up to desktop.

## 5. Technical requirements

| Area | Implementation |
|---|---|
| Framework | Next.js 14.2.35 (App Router) — upgraded from 14.2.18 for a security patch |
| Language | TypeScript, strict mode |
| Styling | Tailwind CSS 3.4 |
| State | React hooks and context (`useExpenses`, `useCloud`, `useToast`, `useDeleteWithUndo`) |
| Share links and QR | URL-fragment payloads compressed with the browser's `CompressionStream`; hand-written QR encoder, no library |
| Charts | Hand-built SVG/CSS, with no chart library |
| Date picker | Native `<input type="date">` |
| Currency | `Intl.NumberFormat`, USD |
| Runtime dependencies | `next`, `react`, `react-dom` only |
| Node.js | 18.17 or later |

## 6. Out of scope
- User accounts, a backend, or syncing across devices.
- Real connections to email or third-party services: Share & export simulates them, clearly labelled as a demo.
- Running automations while no app tab is open.
- Multiple currencies or editable categories.
- Budgets, recurring expenses, or CSV import.

## 7. Delivery
- `npm run build` passes with no type errors and no lint errors or warnings.
- Run and test instructions are in [README.md](README.md).

---

## Appendix A — Original brief

The requirements as originally given, kept verbatim for reference.

### Application overview

Build a complete expense tracking web app that helps users manage their personal finances. The app should feel modern, intuitive, and professional.

### Core features

- Add expenses with date, amount, category, and description
- View expenses in a clean, organized list
- Filter expenses by date range and category
- Dashboard with spending summaries and basic analytics
- Categories: Food, Transportation, Entertainment, Shopping, Bills, Other
- Data persistence using localStorage for this demo

### Technical requirements

- NextJS 14 with App Router
- TypeScript for type safety
- Tailwind CSS for styling with a modern, clean design
- Responsive design that works on desktop and mobile
- Use React hooks for state management
- Form validation for expense inputs
- Date picker for expense dates
- Currency formatting for amounts

### Design requirements

- Clean, modern interface with a professional color scheme
- Intuitive navigation and user experience
- Visual feedback for user actions
- Loading states and error handling
- Mobile-responsive design

### Specific functionality

- Expense form with validation
- Expense list with search and filter capabilities
- Summary cards showing total spending, monthly spending, top categories
- Basic charts or visual representations of spending patterns
- Export functionality (at least CSV)
- Delete and edit existing expenses

### Closing instructions

> Please create this as a complete, production-ready application. Set up the project structure, implement all features, and make sure everything works together seamlessly. Focus on creating something that looks professional and that I could actually use to track my expenses.
>
> When you're done, provide instructions on how to run the application and test all features.
