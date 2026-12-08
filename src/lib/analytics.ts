import { CATEGORIES, type Category, type Expense, type ExpenseFilters, type SortKey } from "./types";
import { monthKey, toISODate } from "./format";

export function filterExpenses(expenses: Expense[], filters: ExpenseFilters): Expense[] {
  const q = filters.search.trim().toLowerCase();
  return expenses.filter((e) => {
    if (filters.category !== "All" && e.category !== filters.category) return false;
    if (filters.from && e.date < filters.from) return false;
    if (filters.to && e.date > filters.to) return false;
    if (q) {
      const haystack = `${e.description} ${e.category} ${e.amount.toFixed(2)}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function sortExpenses(expenses: Expense[], sort: SortKey): Expense[] {
  const copy = [...expenses];
  copy.sort((a, b) => {
    switch (sort) {
      case "date-asc":
        return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
      case "amount-desc":
        return b.amount - a.amount;
      case "amount-asc":
        return a.amount - b.amount;
      case "date-desc":
      default:
        return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
    }
  });
  return copy;
}

export function sum(expenses: Expense[]): number {
  return Math.round(expenses.reduce((acc, e) => acc + e.amount, 0) * 100) / 100;
}

export interface CategoryTotal {
  category: Category;
  total: number;
  count: number;
  share: number;
}

export function totalsByCategory(expenses: Expense[]): CategoryTotal[] {
  const grand = sum(expenses);
  return CATEGORIES.map((category) => {
    const items = expenses.filter((e) => e.category === category);
    const total = sum(items);
    return { category, total, count: items.length, share: grand > 0 ? total / grand : 0 };
  })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.total - a.total);
}

export interface MonthTotal {
  key: string;
  total: number;
}

/** Totals for the last `months` calendar months, including the current one, oldest first. */
export function monthlyTotals(expenses: Expense[], months = 6, now = new Date()): MonthTotal[] {
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(toISODate(d).slice(0, 7));
  }
  const totals = new Map(keys.map((k) => [k, 0]));
  for (const e of expenses) {
    const k = monthKey(e.date);
    if (totals.has(k)) totals.set(k, (totals.get(k) ?? 0) + e.amount);
  }
  return keys.map((key) => ({ key, total: Math.round((totals.get(key) ?? 0) * 100) / 100 }));
}

export function currentMonthKey(now = new Date()): string {
  return toISODate(now).slice(0, 7);
}

export function previousMonthKey(now = new Date()): string {
  return toISODate(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
}
