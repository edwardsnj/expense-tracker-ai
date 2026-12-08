import type { Category, ExpenseInput } from "./types";
import { toISODate } from "./format";

const TEMPLATES: Array<[Category, string, number, number]> = [
  ["Food", "Groceries", 45, 140],
  ["Food", "Lunch with coworkers", 12, 28],
  ["Food", "Coffee", 4, 7],
  ["Transportation", "Gas", 35, 60],
  ["Transportation", "Rideshare", 11, 32],
  ["Entertainment", "Movie tickets", 18, 35],
  ["Entertainment", "Streaming subscription", 15.99, 15.99],
  ["Shopping", "Clothing", 30, 120],
  ["Shopping", "Household supplies", 15, 55],
  ["Bills", "Electricity", 70, 110],
  ["Bills", "Internet", 65, 65],
  ["Bills", "Phone", 45, 45],
  ["Other", "Gift", 20, 80],
];

/** Generates ~5 months of realistic-looking demo data. */
export function generateSampleExpenses(now = new Date()): ExpenseInput[] {
  const result: ExpenseInput[] = [];
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let daysAgo = 0; daysAgo < 150; daysAgo++) {
    const perDay = rand() < 0.55 ? 1 : rand() < 0.5 ? 0 : 2;
    for (let i = 0; i < perDay; i++) {
      const [category, description, min, max] = TEMPLATES[Math.floor(rand() * TEMPLATES.length)];
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
      result.push({
        date: toISODate(date),
        category,
        description,
        amount: Math.round((min + rand() * (max - min)) * 100) / 100,
      });
    }
  }
  return result;
}
