"use client";

import { useMemo, useState } from "react";
import { EXPORT_FORMATS, previewText, type ExportOptions, type ExportSummary } from "@/lib/export";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { CATEGORY_STYLES } from "@/lib/categories";
import { CategoryBadge } from "../CategoryBadge";

const TABLE_LIMIT = 100;
const RAW_LIMIT = 12;

interface Props {
  rows: Expense[];
  options: ExportOptions;
  summary: ExportSummary;
  totalAvailable: number;
}

export function ExportPreview({ rows, options, summary, totalAvailable }: Props) {
  const [view, setView] = useState<"table" | "raw">("table");
  const spec = EXPORT_FORMATS[options.format];
  const showRaw = view === "raw" && spec.isText;
  const raw = useMemo(() => (showRaw ? previewText(rows, options, RAW_LIMIT) : ""), [showRaw, rows, options]);

  return (
    <div className="space-y-5">
      <ExportSummaryCard summary={summary} totalAvailable={totalAvailable} />

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">Preview</h3>
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium" role="tablist" aria-label="Preview mode">
            {(["table", "raw"] as const).map((v) => {
              const unavailable = v === "raw" && !spec.isText;
              const active = v === "table" ? !showRaw : showRaw;
              return (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={unavailable}
                  title={unavailable ? `Raw preview isn't available for ${spec.label}` : undefined}
                  onClick={() => setView(v)}
                  className={`rounded-md px-2.5 py-1 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {v === "table" ? "Table" : `Raw ${spec.label}`}
                </button>
              );
            })}
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No expenses match these options</p>
            <p className="mt-1 text-sm text-slate-500">Widen the date range or select more categories.</p>
          </div>
        ) : showRaw ? (
          <div>
            <pre className="max-h-[26rem] overflow-auto rounded-xl bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
              {raw}
            </pre>
            {rows.length > RAW_LIMIT && (
              <p className="mt-2 text-xs text-slate-500">
                Showing the first {RAW_LIMIT} of {rows.length.toLocaleString()} records. The file contains all of them.
              </p>
            )}
          </div>
        ) : (
          <div>
            <div className="max-h-[26rem] overflow-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[34rem] text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 shadow-[inset_0_-1px_0_theme(colors.slate.200)]">
                  <tr>
                    <th scope="col" className="px-3 py-2">Date</th>
                    <th scope="col" className="px-3 py-2">Category</th>
                    <th scope="col" className="px-3 py-2">Description</th>
                    <th scope="col" className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, TABLE_LIMIT).map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDate(e.date)}</td>
                      <td className="px-3 py-2">
                        <CategoryBadge category={e.category} />
                      </td>
                      <td className="max-w-[16rem] truncate px-3 py-2 text-slate-800" title={e.description}>
                        {e.description}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums text-slate-900">
                        {formatCurrency(e.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="sticky bottom-0 bg-white text-sm font-semibold text-slate-900 shadow-[inset_0_1px_0_theme(colors.slate.200)]">
                  <tr>
                    <td className="px-3 py-2" colSpan={3}>
                      Total
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(summary.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {rows.length > TABLE_LIMIT && (
              <p className="mt-2 text-xs text-slate-500">
                Previewing the first {TABLE_LIMIT} of {rows.length.toLocaleString()} rows. The total covers all of them.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function ExportSummaryCard({ summary, totalAvailable }: { summary: ExportSummary; totalAvailable: number }) {
  const span = summary.earliest
    ? summary.earliest === summary.latest
      ? formatDate(summary.earliest)
      : `${formatDate(summary.earliest)} – ${formatDate(summary.latest!)}`
    : "—";
  return (
    <section aria-label="Export summary" className="rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-4">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Records" value={summary.count.toLocaleString()} hint={`of ${totalAvailable.toLocaleString()} total`} />
        <Stat label="Total" value={formatCurrency(summary.total)} />
        <Stat label="Average" value={summary.count ? formatCurrency(summary.average) : "—"} />
        <Stat label="Date span" value={span} small />
      </dl>
      {summary.byCategory.length > 0 && (
        <div className="mt-4">
          <div className="flex h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
            {summary.byCategory.map((c) => (
              <span
                key={c.category}
                className="h-full border-r-2 border-white last:border-r-0"
                style={{ width: `${summary.total ? (c.total / summary.total) * 100 : 0}%`, backgroundColor: CATEGORY_STYLES[c.category].color }}
              />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            {summary.byCategory.map((c) => (
              <li key={c.category} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_STYLES[c.category].color }} aria-hidden />
                {c.category} <span className="tabular-nums text-slate-500">{formatCurrency(c.total)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, hint, small }: { label: string; value: string; hint?: string; small?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={`mt-1 font-semibold tabular-nums text-slate-900 ${small ? "text-sm" : "text-lg"}`}>{value}</dd>
      {hint && <dd className="text-xs text-slate-500">{hint}</dd>}
    </div>
  );
}
