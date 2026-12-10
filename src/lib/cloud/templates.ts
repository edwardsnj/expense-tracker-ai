import { sortExpenses, sum, totalsByCategory } from "../analytics";
import { formatCurrency, formatDate, formatMonthKey, monthKey, toISODate } from "../format";
import { CATEGORIES, type Expense } from "../types";
import type { Report, ReportTable, TemplateId } from "./types";

export interface Period {
  id: string;
  label: string;
  range: (now: Date) => { from: string; to: string; label: string };
}

export interface Template {
  id: TemplateId;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  periods: Period[];
  /** Full backups hold every record, so they aren't offered as share links. */
  shareable: boolean;
  build: (expenses: Expense[], period: { from: string; to: string; label: string }, now: Date) => Report;
}

// ---------------------------------------------------------------------------
// Periods

const iso = toISODate;
const monthLabel = (d: Date) => d.toLocaleDateString("en-US", { month: "long", year: "numeric" });

const THIS_MONTH: Period = {
  id: "this-month",
  label: "This month",
  range: (now) => ({ from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now), label: monthLabel(now) }),
};
const LAST_MONTH: Period = {
  id: "last-month",
  label: "Last month",
  range: (now) => {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { from: iso(start), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)), label: monthLabel(start) };
  },
};
const lastMonths = (n: number): Period => ({
  id: `last-${n}-months`,
  label: `Last ${n} months`,
  range: (now) => ({
    from: iso(new Date(now.getFullYear(), now.getMonth() - (n - 1), 1)),
    to: iso(now),
    label: `Last ${n} months`,
  }),
});
const THIS_YEAR: Period = {
  id: "this-year",
  label: "This year",
  range: (now) => ({ from: `${now.getFullYear()}-01-01`, to: iso(now), label: `${now.getFullYear()} to date` }),
};
const LAST_YEAR: Period = {
  id: "last-year",
  label: "Last year",
  range: (now) => ({ from: `${now.getFullYear() - 1}-01-01`, to: `${now.getFullYear() - 1}-12-31`, label: String(now.getFullYear() - 1) }),
};
const ALL_TIME: Period = { id: "all-time", label: "All time", range: () => ({ from: "", to: "", label: "All time" }) };

// ---------------------------------------------------------------------------
// Helpers

function inRange(expenses: Expense[], from: string, to: string): Expense[] {
  return expenses.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
}

function pctChange(current: number, previous: number): number | null {
  return previous > 0 ? (current - previous) / previous : null;
}

function signedPercent(p: number): string {
  return `${p >= 0 ? "+" : "−"}${Math.abs(p * 100).toFixed(0)}%`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Month keys (YYYY-MM) from the month of `from` through the month of `to`, at most `max`. */
function monthKeys(from: string, to: string, max: number): string[] {
  const keys: string[] = [];
  const end = to.slice(0, 7);
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  while (keys.length < 240) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    keys.push(key);
    if (key >= end) break;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return keys.slice(-max);
}

function base(templateId: TemplateId, title: string, period: { from: string; to: string; label: string }, now: Date, count: number) {
  return { templateId, title, periodLabel: period.label, from: period.from, to: period.to, generatedAt: now.toISOString(), recordCount: count };
}

// ---------------------------------------------------------------------------
// Templates

const monthlySummary: Template = {
  id: "monthly-summary",
  name: "Monthly Summary",
  tagline: "A one-page snapshot to share",
  description: "Total spent, change from the previous month, category split and the largest purchases.",
  icon: "📅",
  periods: [THIS_MONTH, LAST_MONTH],
  shareable: true,
  build(expenses, period, now) {
    const items = inRange(expenses, period.from, period.to);
    const start = new Date(Number(period.from.slice(0, 4)), Number(period.from.slice(5, 7)) - 1, 1);
    const prevFrom = iso(new Date(start.getFullYear(), start.getMonth() - 1, 1));
    const prevTo = iso(new Date(start.getFullYear(), start.getMonth(), 0));
    const prev = inRange(expenses, prevFrom, prevTo);
    const total = sum(items);
    const prevTotal = sum(prev);
    const change = pctChange(total, prevTotal);
    const cats = totalsByCategory(items);
    const prevCats = new Map(totalsByCategory(prev).map((c) => [c.category, c.total]));
    const days = Math.max(1, Number(period.to.slice(8, 10)));
    const prevName = start.getMonth() === 0 ? "December" : new Date(start.getFullYear(), start.getMonth() - 1, 1).toLocaleDateString("en-US", { month: "long" });

    const insights: string[] = [];
    if (change !== null) insights.push(`Spending is ${change >= 0 ? "up" : "down"} ${Math.abs(change * 100).toFixed(0)}% compared with ${prevName}.`);
    if (cats[0]) insights.push(`${cats[0].category} was the biggest category, at ${(cats[0].share * 100).toFixed(0)}% of the total.`);
    const movers = cats
      .map((c) => ({ c, delta: c.total - (prevCats.get(c.category) ?? 0) }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    if (movers[0] && Math.abs(movers[0].delta) >= 1)
      insights.push(`${movers[0].c.category} changed the most: ${movers[0].delta >= 0 ? "+" : "−"}${formatCurrency(Math.abs(movers[0].delta))} vs ${prevName}.`);
    const top = sortExpenses(items, "amount-desc").slice(0, 5);
    if (top[0]) insights.push(`Largest purchase: ${top[0].description} (${formatCurrency(top[0].amount)}) on ${formatDate(top[0].date)}.`);

    const byCategory: ReportTable = {
      id: "by-category",
      title: "By category",
      columns: [
        { label: "Category", kind: "text" },
        { label: "Expenses", kind: "number" },
        { label: "Total", kind: "currency" },
        { label: "Share", kind: "percent" },
        { label: `vs ${prevName}`, kind: "change" },
      ],
      rows: cats.map((c) => {
        const delta = pctChange(c.total, prevCats.get(c.category) ?? 0);
        return [c.category, c.count, c.total, round2(c.share * 100), delta === null ? null : round2(delta * 100)];
      }),
      footer: ["Total", items.length, total, cats.length ? 100 : 0, change === null ? null : round2(change * 100)],
    };
    const largest: ReportTable = {
      id: "largest",
      title: "Largest purchases",
      columns: [
        { label: "Date", kind: "date" },
        { label: "Description", kind: "text" },
        { label: "Category", kind: "text" },
        { label: "Amount", kind: "currency" },
      ],
      rows: top.map((e) => [e.date, e.description, e.category, e.amount]),
    };

    return {
      ...base("monthly-summary", `Monthly Summary · ${period.label}`, period, now, items.length),
      metrics: [
        { label: "Total spent", value: formatCurrency(total), hint: change === null ? undefined : `${signedPercent(change)} vs ${prevName}` },
        { label: "Expenses", value: String(items.length) },
        { label: "Daily average", value: formatCurrency(total / days) },
        { label: "Top category", value: cats[0]?.category ?? "—" },
      ],
      insights,
      tables: [byCategory, largest],
    };
  },
};

const categoryAnalysis: Template = {
  id: "category-analysis",
  name: "Category Analysis",
  tagline: "Where the money goes, over time",
  description: "Per-category totals, averages and largest items, plus a month-by-month trend table.",
  icon: "📊",
  periods: [lastMonths(3), lastMonths(6), THIS_YEAR, ALL_TIME],
  shareable: true,
  build(expenses, period, now) {
    const items = inRange(expenses, period.from, period.to);
    const total = sum(items);
    const stats = CATEGORIES.map((category) => {
      const list = items.filter((e) => e.category === category);
      const t = sum(list);
      return {
        category,
        count: list.length,
        total: t,
        average: list.length ? round2(t / list.length) : 0,
        largest: list.reduce((m, e) => Math.max(m, e.amount), 0),
        share: total ? round2((t / total) * 100) : 0,
      };
    })
      .filter((s) => s.count > 0)
      .sort((a, b) => b.total - a.total);

    const sorted = sortExpenses(items, "date-asc");
    const from = period.from || sorted[0]?.date || iso(now);
    const keys = monthKeys(from, period.to || iso(now), 12);
    const trend: ReportTable = {
      id: "trend",
      title: keys.length < 12 ? "Monthly trend" : "Monthly trend (last 12 months)",
      columns: [{ label: "Category", kind: "text" }, ...keys.map((k) => ({ label: formatMonthKey(k), kind: "currency" as const }))],
      rows: stats.map((s) => [
        s.category,
        ...keys.map((k) => sum(items.filter((e) => e.category === s.category && monthKey(e.date) === k))),
      ]),
      footer: ["Total", ...keys.map((k) => sum(items.filter((e) => monthKey(e.date) === k)))],
    };

    const mostFrequent = [...stats].sort((a, b) => b.count - a.count)[0];
    const highestAvg = [...stats].sort((a, b) => b.average - a.average)[0];
    const insights: string[] = [];
    if (stats[0]) insights.push(`${stats[0].category} accounts for ${stats[0].share.toFixed(0)}% of spending in this period.`);
    if (mostFrequent && mostFrequent !== stats[0]) insights.push(`${mostFrequent.category} is the most frequent category, with ${mostFrequent.count} expenses.`);
    if (highestAvg) insights.push(`${highestAvg.category} has the highest average expense (${formatCurrency(highestAvg.average)}).`);

    return {
      ...base("category-analysis", `Category Analysis · ${period.label}`, period, now, items.length),
      metrics: [
        { label: "Total spent", value: formatCurrency(total) },
        { label: "Categories used", value: `${stats.length} of ${CATEGORIES.length}` },
        { label: "Most frequent", value: mostFrequent?.category ?? "—" },
        { label: "Highest average", value: highestAvg?.category ?? "—" },
      ],
      insights,
      tables: [
        {
          id: "categories",
          title: "Category breakdown",
          columns: [
            { label: "Category", kind: "text" },
            { label: "Expenses", kind: "number" },
            { label: "Total", kind: "currency" },
            { label: "Average", kind: "currency" },
            { label: "Largest", kind: "currency" },
            { label: "Share", kind: "percent" },
          ],
          rows: stats.map((s) => [s.category, s.count, s.total, s.average, s.largest, s.share]),
          footer: ["Total", items.length, total, items.length ? round2(total / items.length) : 0, null, stats.length ? 100 : 0],
        },
        trend,
      ],
    };
  },
};

const taxReport: Template = {
  id: "tax-report",
  name: "Tax Report",
  tagline: "Year-end totals for your accountant",
  description: "Quarter-by-quarter totals per category for a calendar year, with an itemized list of every expense.",
  icon: "🧾",
  periods: [LAST_YEAR, THIS_YEAR],
  shareable: true,
  build(expenses, period, now) {
    const items = sortExpenses(inRange(expenses, period.from, period.to), "date-asc");
    const quarterOf = (e: Expense) => Math.floor((Number(e.date.slice(5, 7)) - 1) / 3);
    const quarters = [0, 1, 2, 3].map((q) => sum(items.filter((e) => quarterOf(e) === q)));
    const rows = CATEGORIES.map((c) => {
      const list = items.filter((e) => e.category === c);
      return [c, ...[0, 1, 2, 3].map((q) => sum(list.filter((e) => quarterOf(e) === q))), sum(list)];
    }).filter((r) => (r[5] as number) > 0);
    const total = sum(items);
    const busiest = quarters.indexOf(Math.max(...quarters));

    return {
      ...base("tax-report", `Tax Report · ${period.label}`, period, now, items.length),
      metrics: [
        { label: "Total expenses", value: formatCurrency(total) },
        { label: "Records", value: String(items.length) },
        { label: "Busiest quarter", value: total > 0 ? `Q${busiest + 1}` : "—", hint: total > 0 ? formatCurrency(quarters[busiest]) : undefined },
        { label: "Categories", value: String(rows.length) },
      ],
      insights: [],
      note: "Ledgerly doesn't track which expenses are deductible. Review this report with a tax professional.",
      tables: [
        {
          id: "quarters",
          title: "Totals by quarter",
          columns: [
            { label: "Category", kind: "text" },
            { label: "Q1", kind: "currency" },
            { label: "Q2", kind: "currency" },
            { label: "Q3", kind: "currency" },
            { label: "Q4", kind: "currency" },
            { label: "Total", kind: "currency" },
          ],
          rows,
          footer: ["Total", ...quarters, total],
        },
        {
          id: "itemized",
          title: "Itemized expenses",
          itemized: true,
          columns: [
            { label: "Date", kind: "date" },
            { label: "Category", kind: "text" },
            { label: "Description", kind: "text" },
            { label: "Amount", kind: "currency" },
          ],
          rows: items.map((e) => [e.date, e.category, e.description, e.amount]),
          footer: ["Total", null, null, total],
        },
      ],
    };
  },
};

const fullBackup: Template = {
  id: "full-backup",
  name: "Full Backup",
  tagline: "Every record, ready to restore",
  description: "All expenses with IDs and timestamps. Use JSON for a complete, machine-readable backup.",
  icon: "🗄️",
  periods: [ALL_TIME],
  shareable: false,
  build(expenses, period, now) {
    const items = sortExpenses(expenses, "date-asc");
    return {
      ...base("full-backup", "Full Backup", period, now, items.length),
      metrics: [
        { label: "Records", value: String(items.length) },
        { label: "Total", value: formatCurrency(sum(items)) },
        { label: "First expense", value: items[0] ? formatDate(items[0].date) : "—" },
        { label: "Latest expense", value: items.length ? formatDate(items[items.length - 1].date) : "—" },
      ],
      insights: [],
      tables: [
        {
          id: "expenses",
          title: "All expenses",
          itemized: true,
          columns: [
            { label: "Date", kind: "date" },
            { label: "Category", kind: "text" },
            { label: "Description", kind: "text" },
            { label: "Amount", kind: "currency" },
            { label: "ID", kind: "text" },
            { label: "Created", kind: "text" },
            { label: "Updated", kind: "text" },
          ],
          rows: items.map((e) => [e.date, e.category, e.description, e.amount, e.id, e.createdAt, e.updatedAt]),
        },
      ],
    };
  },
};

export const TEMPLATES: Record<TemplateId, Template> = {
  "monthly-summary": monthlySummary,
  "category-analysis": categoryAnalysis,
  "tax-report": taxReport,
  "full-backup": fullBackup,
};

export const TEMPLATE_ORDER: TemplateId[] = ["monthly-summary", "category-analysis", "tax-report", "full-backup"];

export function getPeriod(templateId: TemplateId, periodId: string): Period {
  const t = TEMPLATES[templateId];
  return t.periods.find((p) => p.id === periodId) ?? t.periods[0];
}

export function buildReport(expenses: Expense[], templateId: TemplateId, periodId: string, now = new Date()): Report {
  return TEMPLATES[templateId].build(expenses, getPeriod(templateId, periodId).range(now), now);
}
