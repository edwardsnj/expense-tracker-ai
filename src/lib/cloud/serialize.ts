import { escapeCsvCell } from "../csv";
import { formatCurrency, formatDate } from "../format";
import type { Expense } from "../types";
import type { Cell, ColumnKind, FileFormat, Report, ReportTable } from "./types";

export function formatCell(value: Cell, kind: ColumnKind): string {
  if (value === null || value === "") return "—";
  if (typeof value === "string") return kind === "date" ? formatDate(value) : value;
  switch (kind) {
    case "currency":
      return formatCurrency(value);
    case "percent":
      return `${value.toFixed(1)}%`;
    case "change":
      return `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(0)}%`;
    default:
      return value.toLocaleString("en-US");
  }
}

/** Raw cell value for files: numbers stay numeric, money keeps two decimals. */
function rawCell(value: Cell, kind: ColumnKind): string {
  if (value === null) return "";
  if (typeof value === "number") return kind === "currency" ? value.toFixed(2) : String(value);
  return value;
}

function headerLines(report: Report): string[][] {
  return [
    [report.title],
    [`Period: ${report.periodLabel}`],
    [`Generated: ${new Date(report.generatedAt).toLocaleString("en-US")}`],
  ];
}

function delimited(report: Report, sep: string, escape: (s: string) => string): string {
  // Numbers are written raw: escaping is for text, and would turn -55.2 into '-55.2.
  const cells = (row: Cell[], cols: ReportTable["columns"]) =>
    row.map((v, i) => (typeof v === "number" ? rawCell(v, cols[i].kind) : escape(rawCell(v, cols[i].kind))));
  const lines: string[][] = headerLines(report).map((l) => l.map(escape));
  for (const t of report.tables) {
    lines.push([], [escape(t.title)], t.columns.map((c) => escape(c.label)));
    for (const row of t.rows) lines.push(cells(row, t.columns));
    if (t.footer) lines.push(cells(t.footer, t.columns));
  }
  return lines.map((l) => l.join(sep)).join("\r\n");
}

export function reportToCsv(report: Report): string {
  return delimited(report, ",", escapeCsvCell);
}

/** Tab-separated text that pastes cleanly into Google Sheets or Excel. */
export function reportToTsv(report: Report): string {
  return delimited(report, "\t", (s) => s.replace(/[\t\r\n]+/g, " "));
}

export function reportToJson(report: Report): string {
  return JSON.stringify(
    {
      app: "Ledgerly",
      schemaVersion: 1,
      report: {
        ...report,
        tables: report.tables.map((t) => ({
          id: t.id,
          title: t.title,
          rows: t.rows.map((row) => Object.fromEntries(row.map((v, i) => [t.columns[i].label, v]))),
          ...(t.footer ? { footer: Object.fromEntries(t.footer.map((v, i) => [t.columns[i].label, v])) } : {}),
        })),
      },
    },
    null,
    2,
  );
}

/** A full backup as JSON is the raw records, so it can be restored as-is. */
export function backupToJson(expenses: Expense[], generatedAt: string): string {
  return JSON.stringify({ app: "Ledgerly", schemaVersion: 1, exportedAt: generatedAt, expenses }, null, 2);
}

export function serialize(report: Report, format: FileFormat, expenses: Expense[]): { content: string; mimeType: string } {
  if (format === "json") {
    const content = report.templateId === "full-backup" ? backupToJson(expenses, report.generatedAt) : reportToJson(report);
    return { content, mimeType: "application/json" };
  }
  // Byte-order mark so Excel detects UTF-8.
  return { content: "﻿" + reportToCsv(report), mimeType: "text/csv;charset=utf-8" };
}

export function slugFilename(report: Report, format: FileFormat): string {
  const slug = `ledgerly-${report.title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug}.${format}`;
}

export function byteSize(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function downloadText(content: string, mimeType: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
