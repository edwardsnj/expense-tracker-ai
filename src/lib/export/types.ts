import type { Category, Expense, SortKey } from "../types";

export type ExportFormat = "csv" | "json" | "pdf";

export interface ExportOptions {
  format: ExportFormat;
  /** Inclusive YYYY-MM-DD bounds; empty string means unbounded. */
  from: string;
  to: string;
  categories: Category[];
  search: string;
  sort: SortKey;
  /** Base filename, without extension. */
  filename: string;
}

export interface ExportSummary {
  count: number;
  total: number;
  average: number;
  earliest?: string;
  latest?: string;
  byCategory: { category: Category; count: number; total: number }[];
}

export interface ExportContext {
  rows: Expense[];
  options: ExportOptions;
  summary: ExportSummary;
  generatedAt: Date;
}

export interface ExportFormatSpec {
  id: ExportFormat;
  label: string;
  description: string;
  extension: string;
  mimeType: string;
  /** Raw text preview is offered only for text formats. */
  isText: boolean;
  build: (ctx: ExportContext) => BlobPart;
}
