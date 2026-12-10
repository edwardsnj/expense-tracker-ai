import { formatCell } from "@/lib/cloud/serialize";
import type { Report } from "@/lib/cloud/types";

interface Props {
  report: Report;
  /** Limit rows per table (previews); the footer still reflects all rows. */
  maxRows?: number;
  compact?: boolean;
}

/** Renders any template's report: metrics, insights, tables. Used for previews and the share page. */
export function ReportView({ report, maxRows, compact = false }: Props) {
  return (
    <article className={compact ? "space-y-4" : "space-y-6"}>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {report.metrics.map((m) => (
          <div key={m.label} className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200/70">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{m.label}</dt>
            <dd className={`mt-0.5 truncate font-semibold tabular-nums text-slate-900 ${compact ? "text-base" : "text-lg"}`}>{m.value}</dd>
            {m.hint && <dd className="text-xs text-slate-500">{m.hint}</dd>}
          </div>
        ))}
      </dl>

      {report.insights.length > 0 && (
        <ul className="space-y-1.5 rounded-xl bg-brand-50/60 px-4 py-3 text-sm text-slate-700 ring-1 ring-inset ring-brand-100">
          {report.insights.map((text) => (
            <li key={text} className="flex gap-2">
              <span aria-hidden className="text-brand-600">✦</span>
              {text}
            </li>
          ))}
        </ul>
      )}

      {report.tables.map((t) => {
        const rows = maxRows ? t.rows.slice(0, maxRows) : t.rows;
        return (
          <section key={t.id}>
            <h3 className="mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold text-slate-900">
              {t.title}
              <span className="text-xs font-normal text-slate-500">
                {t.rows.length} {t.rows.length === 1 ? "row" : "rows"}
              </span>
            </h3>
            <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>
                    {t.columns.map((c) => (
                      <th key={c.label} scope="col" className={`whitespace-nowrap px-3 py-2 ${alignClass(c.kind)}`}>
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={t.columns.length} className="px-3 py-6 text-center text-slate-500">
                        No expenses in this period.
                      </td>
                    </tr>
                  )}
                  {rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((v, j) => (
                        <td key={j} className={`whitespace-nowrap px-3 py-2 tabular-nums text-slate-700 ${alignClass(t.columns[j].kind)}`}>
                          {formatCell(v, t.columns[j].kind)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {t.footer && rows.length > 0 && (
                  <tfoot className="border-t border-slate-200 bg-slate-50/60 font-semibold text-slate-900">
                    <tr>
                      {t.footer.map((v, j) => (
                        <td key={j} className={`whitespace-nowrap px-3 py-2 tabular-nums ${alignClass(t.columns[j].kind)}`}>
                          {v === null ? "" : formatCell(v, t.columns[j].kind)}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {maxRows && t.rows.length > maxRows && (
              <p className="mt-1.5 text-xs text-slate-500">
                Showing {maxRows} of {t.rows.length} rows. The export includes all of them.
              </p>
            )}
          </section>
        );
      })}

      {report.note && <p className="text-xs text-slate-500">{report.note}</p>}
    </article>
  );
}

function alignClass(kind: string): string {
  return kind === "text" || kind === "date" ? "text-left" : "text-right";
}
