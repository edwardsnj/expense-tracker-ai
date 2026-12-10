import type { Expense } from "./types";
import { todayISO } from "./format";

export function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula injection, then quote if needed.
  let v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function expensesToCsv(expenses: Expense[]): string {
  const header = ["Date", "Category", "Description", "Amount"];
  const rows = expenses.map((e) =>
    [e.date, e.category, e.description, e.amount.toFixed(2)].map(escapeCsvCell).join(","),
  );
  return [header.join(","), ...rows].join("\r\n");
}

export function downloadCsv(expenses: Expense[], filename = `expenses-${todayISO()}.csv`): void {
  // BOM so Excel opens UTF-8 correctly.
  const blob = new Blob(["\uFEFF" + expensesToCsv(expenses)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
