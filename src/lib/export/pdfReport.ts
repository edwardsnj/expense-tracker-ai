import { CATEGORY_STYLES } from "../categories";
import { formatCurrency, formatDate } from "../format";
import { CATEGORIES } from "../types";
import { PdfDocument, fitText } from "./pdf";
import { describeRange } from "./selection";
import type { ExportContext } from "./types";

const INK = "#0f172a"; // slate-900
const MUTED = "#64748b"; // slate-500
const RULE = "#e2e8f0"; // slate-200
const HEADER_FILL = "#f1f5f9"; // slate-100
const ZEBRA_FILL = "#f8fafc"; // slate-50
const ACCENT = "#4f46e5"; // brand-600

const MARGIN = 48;
const ROW = 18;
const FOOTER_SPACE = 48;

/** Lay out a paginated expense report: header, summary, category breakdown, transactions. */
export function buildPdfReport({ rows, options, summary, generatedAt }: ExportContext): Uint8Array {
  const doc = new PdfDocument("Expense report");
  const right = doc.width - MARGIN;
  const contentWidth = right - MARGIN;
  let y = doc.height - MARGIN;

  const ensureSpace = (needed: number, onNewPage?: () => void) => {
    if (y - needed < FOOTER_SPACE + 12) {
      doc.addPage();
      y = doc.height - MARGIN;
      onNewPage?.();
    }
  };

  // Title block
  doc.rect(0, doc.height - 6, doc.width, 6, ACCENT);
  doc.text(MARGIN, y - 14, "Expense report", { font: "bold", size: 20 });
  y -= 34;
  const generated = generatedAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  doc.text(MARGIN, y, `Generated ${generated} · Ledgerly`, { size: 9, color: MUTED });
  y -= 22;

  const allCategories = options.categories.length === CATEGORIES.length;
  const filters: [string, string][] = [
    ["Period", describeRange(options.from, options.to)],
    ["Categories", allCategories ? "All categories" : options.categories.join(", ")],
  ];
  if (options.search.trim()) filters.push(["Search", `“${options.search.trim()}”`]);
  for (const [label, value] of filters) {
    doc.text(MARGIN, y, label, { font: "bold", size: 9, color: MUTED });
    doc.text(MARGIN + 70, y, fitText(value, "regular", 9, contentWidth - 70), { size: 9 });
    y -= 14;
  }
  y -= 10;

  // Summary tiles
  const tiles: [string, string][] = [
    ["Records", summary.count.toLocaleString("en-US")],
    ["Total", formatCurrency(summary.total)],
    ["Average", summary.count ? formatCurrency(summary.average) : "—"],
    ["Date span", summary.earliest ? `${formatDate(summary.earliest)} – ${formatDate(summary.latest!)}` : "—"],
  ];
  const gap = 8;
  const widths = [90, 110, 100];
  widths.push(contentWidth - widths.reduce((a, b) => a + b, 0) - gap * 3);
  let x = MARGIN;
  tiles.forEach(([label, value], i) => {
    doc.rect(x, y - 44, widths[i], 44, HEADER_FILL);
    doc.text(x + 10, y - 16, label.toUpperCase(), { font: "bold", size: 7, color: MUTED });
    doc.text(x + 10, y - 34, fitText(value, "bold", 12, widths[i] - 20), { font: "bold", size: 12 });
    x += widths[i] + gap;
  });
  y -= 70;

  // Category breakdown
  if (summary.byCategory.length > 0) {
    doc.text(MARGIN, y, "By category", { font: "bold", size: 12 });
    y -= 20;
    const cols = { count: right - 190, share: right - 110, total: right - 8 };
    const breakdownHeader = () => {
      doc.rect(MARGIN, y - 5, contentWidth, ROW, HEADER_FILL);
      doc.text(MARGIN + 8, y, "Category", { font: "bold", size: 8, color: MUTED });
      doc.text(cols.count, y, "Count", { font: "bold", size: 8, color: MUTED, align: "right" });
      doc.text(cols.share, y, "Share", { font: "bold", size: 8, color: MUTED, align: "right" });
      doc.text(cols.total, y, "Total", { font: "bold", size: 8, color: MUTED, align: "right" });
      y -= ROW;
    };
    breakdownHeader();
    for (const c of summary.byCategory) {
      ensureSpace(ROW, breakdownHeader);
      const share = summary.total > 0 ? (c.total / summary.total) * 100 : 0;
      doc.rect(MARGIN + 8, y - 0.5, 6, 6, CATEGORY_STYLES[c.category].color);
      doc.text(MARGIN + 20, y, c.category, { size: 9 });
      doc.text(cols.count, y, String(c.count), { size: 9, align: "right" });
      doc.text(cols.share, y, `${share.toFixed(1)}%`, { size: 9, align: "right" });
      doc.text(cols.total, y, formatCurrency(c.total), { size: 9, align: "right" });
      doc.line(MARGIN, y - 5, right, y - 5, RULE);
      y -= ROW;
    }
    y -= 18;
  }

  // Transactions
  ensureSpace(ROW * 3);
  doc.text(MARGIN, y, "Transactions", { font: "bold", size: 12 });
  y -= 20;
  const col = { date: MARGIN + 8, category: MARGIN + 88, description: MARGIN + 188, amount: right - 8 };
  const descriptionWidth = col.amount - 70 - col.description;
  const tableHeader = () => {
    doc.rect(MARGIN, y - 5, contentWidth, ROW, HEADER_FILL);
    doc.text(col.date, y, "Date", { font: "bold", size: 8, color: MUTED });
    doc.text(col.category, y, "Category", { font: "bold", size: 8, color: MUTED });
    doc.text(col.description, y, "Description", { font: "bold", size: 8, color: MUTED });
    doc.text(col.amount, y, "Amount", { font: "bold", size: 8, color: MUTED, align: "right" });
    y -= ROW;
  };
  tableHeader();
  if (rows.length === 0) {
    doc.text(col.date, y, "No expenses match the selected filters.", { size: 9, color: MUTED });
    y -= ROW;
  }
  rows.forEach((e, i) => {
    ensureSpace(ROW, tableHeader);
    if (i % 2 === 1) doc.rect(MARGIN, y - 5, contentWidth, ROW, ZEBRA_FILL);
    doc.text(col.date, y, formatDate(e.date), { size: 9 });
    doc.rect(col.category, y - 0.5, 6, 6, CATEGORY_STYLES[e.category].color);
    doc.text(col.category + 12, y, e.category, { size: 9 });
    doc.text(col.description, y, fitText(e.description, "regular", 9, descriptionWidth), { size: 9 });
    doc.text(col.amount, y, formatCurrency(e.amount), { size: 9, align: "right" });
    y -= ROW;
  });
  ensureSpace(ROW + 6, tableHeader);
  doc.line(MARGIN, y + ROW - 5, right, y + ROW - 5, INK, 0.75);
  y -= 2;
  doc.text(col.date, y, `Total (${summary.count} ${summary.count === 1 ? "expense" : "expenses"})`, { font: "bold", size: 9 });
  doc.text(col.amount, y, formatCurrency(summary.total), { font: "bold", size: 9, align: "right" });

  // Footers, now that the page count is known
  for (let i = 0; i < doc.pageCount; i++) {
    doc.onPage(i, () => {
      doc.line(MARGIN, FOOTER_SPACE - 10, right, FOOTER_SPACE - 10, RULE);
      doc.text(MARGIN, FOOTER_SPACE - 24, "Ledgerly · Expense report", { size: 8, color: MUTED });
      doc.text(right, FOOTER_SPACE - 24, `Page ${i + 1} of ${doc.pageCount}`, { size: 8, color: MUTED, align: "right" });
    });
  }

  return doc.toBytes();
}
