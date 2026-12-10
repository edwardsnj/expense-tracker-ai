import { filterExpenses, sortExpenses, sum } from "../analytics";
import { formatDate, toISODate, todayISO } from "../format";
import { CATEGORIES, type Category, type Expense } from "../types";
import type { ExportOptions, ExportSummary } from "./types";

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  format: "csv",
  from: "",
  to: "",
  categories: [...CATEGORIES],
  search: "",
  sort: "date-desc",
  filename: "",
};

/** Rows matching the date range and search, before the category filter. */
export function selectInRange(expenses: Expense[], o: Pick<ExportOptions, "from" | "to" | "search">): Expense[] {
  return filterExpenses(expenses, { search: o.search, category: "All", from: o.from, to: o.to });
}

export function selectForExport(expenses: Expense[], o: Omit<ExportOptions, "filename">): Expense[] {
  const wanted = new Set<Category>(o.categories);
  return sortExpenses(
    selectInRange(expenses, o).filter((e) => wanted.has(e.category)),
    o.sort,
  );
}

export function summarize(rows: Expense[]): ExportSummary {
  const total = sum(rows);
  let earliest: string | undefined;
  let latest: string | undefined;
  for (const e of rows) {
    if (!earliest || e.date < earliest) earliest = e.date;
    if (!latest || e.date > latest) latest = e.date;
  }
  const byCategory = CATEGORIES.map((category) => {
    const items = rows.filter((e) => e.category === category);
    return { category, count: items.length, total: sum(items) };
  })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.total - a.total);
  return { count: rows.length, total, average: rows.length ? total / rows.length : 0, earliest, latest, byCategory };
}

// ---------------------------------------------------------------------------
// Date presets

export interface DatePreset {
  id: string;
  label: string;
  range: (now: Date) => { from: string; to: string };
}

export const DATE_PRESETS: DatePreset[] = [
  {
    id: "this-month",
    label: "This month",
    range: (now) => ({ from: toISODate(new Date(now.getFullYear(), now.getMonth(), 1)), to: toISODate(now) }),
  },
  {
    id: "last-month",
    label: "Last month",
    range: (now) => ({
      from: toISODate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      to: toISODate(new Date(now.getFullYear(), now.getMonth(), 0)),
    }),
  },
  {
    id: "last-90",
    label: "Last 90 days",
    range: (now) => ({
      from: toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89)),
      to: toISODate(now),
    }),
  },
  {
    id: "ytd",
    label: "Year to date",
    range: (now) => ({ from: toISODate(new Date(now.getFullYear(), 0, 1)), to: toISODate(now) }),
  },
  { id: "all", label: "All time", range: () => ({ from: "", to: "" }) },
];

export function activePresetId(from: string, to: string, now = new Date()): string | undefined {
  return DATE_PRESETS.find((p) => {
    const r = p.range(now);
    return r.from === from && r.to === to;
  })?.id;
}

export function describeRange(from: string, to: string): string {
  if (!from && !to) return "All dates";
  if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
  return from ? `From ${formatDate(from)}` : `Through ${formatDate(to)}`;
}

// ---------------------------------------------------------------------------
// Filenames and validation

const ILLEGAL_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;

/** Strip characters that are illegal on common file systems, and a trailing extension. */
export function sanitizeFilename(name: string, extension: string): string {
  let base = name.replace(ILLEGAL_FILENAME_CHARS, "").replace(/\s+/g, " ").trim();
  if (base.toLowerCase().endsWith(`.${extension}`)) base = base.slice(0, -(extension.length + 1));
  return base.replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 120);
}

export function suggestFilename(from: string, to: string): string {
  if (from && to) return `ledgerly-expenses-${from}-to-${to}`;
  if (from) return `ledgerly-expenses-since-${from}`;
  if (to) return `ledgerly-expenses-through-${to}`;
  return `ledgerly-expenses-${todayISO()}`;
}

export interface ExportErrors {
  range?: string;
  categories?: string;
  filename?: string;
}

export function validateExport(o: ExportOptions, extension: string): ExportErrors {
  const errors: ExportErrors = {};
  if (o.from && o.to && o.from > o.to) errors.range = "Start date must be on or before the end date.";
  if (o.categories.length === 0) errors.categories = "Select at least one category.";
  if (!sanitizeFilename(o.filename, extension)) errors.filename = "Enter a filename.";
  return errors;
}
