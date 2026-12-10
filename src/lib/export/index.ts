import { expensesToCsv } from "../csv";
import { CATEGORIES } from "../types";
import { buildPdfReport } from "./pdfReport";
import { sanitizeFilename, summarize } from "./selection";
import type { ExportContext, ExportFormat, ExportFormatSpec, ExportOptions } from "./types";
import type { Expense } from "../types";

export * from "./types";
export * from "./selection";

function buildJson({ rows, options, summary, generatedAt }: ExportContext): string {
  const payload = {
    meta: {
      app: "Ledgerly",
      schemaVersion: 1,
      generatedAt: generatedAt.toISOString(),
      filters: {
        from: options.from || null,
        to: options.to || null,
        categories: options.categories.length === CATEGORIES.length ? "all" : options.categories,
        search: options.search.trim() || null,
      },
      sort: options.sort,
      count: summary.count,
      total: summary.total,
    },
    expenses: rows.map(({ id, date, category, amount, description, createdAt, updatedAt }) => ({
      id,
      date,
      category,
      amount,
      description,
      createdAt,
      updatedAt,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export const EXPORT_FORMATS: Record<ExportFormat, ExportFormatSpec> = {
  csv: {
    id: "csv",
    label: "CSV",
    description: "Spreadsheet-ready. Opens in Excel, Numbers and Google Sheets.",
    extension: "csv",
    mimeType: "text/csv;charset=utf-8",
    isText: true,
    // Byte-order mark so Excel detects UTF-8.
    build: ({ rows }) => "﻿" + expensesToCsv(rows),
  },
  json: {
    id: "json",
    label: "JSON",
    description: "Structured data with full records and export metadata.",
    extension: "json",
    mimeType: "application/json",
    isText: true,
    build: buildJson,
  },
  pdf: {
    id: "pdf",
    label: "PDF",
    description: "Formatted report with summary, category breakdown and table.",
    extension: "pdf",
    mimeType: "application/pdf",
    isText: false,
    build: (ctx) => buildPdfReport(ctx),
  },
};

export const EXPORT_FORMAT_ORDER: ExportFormat[] = ["csv", "json", "pdf"];

export function fullFilename(options: ExportOptions): string {
  const spec = EXPORT_FORMATS[options.format];
  return `${sanitizeFilename(options.filename, spec.extension)}.${spec.extension}`;
}

export function buildExport(rows: Expense[], options: ExportOptions, generatedAt = new Date()): { blob: Blob; filename: string } {
  const spec = EXPORT_FORMATS[options.format];
  const content = spec.build({ rows, options, summary: summarize(rows), generatedAt });
  return { blob: new Blob([content], { type: spec.mimeType }), filename: fullFilename(options) };
}

/** Text of the first rows in a text format, for the raw preview. */
export function previewText(rows: Expense[], options: ExportOptions, limit: number): string {
  const spec = EXPORT_FORMATS[options.format];
  if (!spec.isText) return "";
  const sample = rows.slice(0, limit);
  const text = String(spec.build({ rows: sample, options, summary: summarize(rows), generatedAt: new Date() }));
  return text.replace(/^﻿/, "");
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
