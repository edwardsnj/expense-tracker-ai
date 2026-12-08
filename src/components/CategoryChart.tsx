"use client";

import { useState } from "react";
import type { CategoryTotal } from "@/lib/analytics";
import { CATEGORY_STYLES } from "@/lib/categories";
import { formatCurrency } from "@/lib/format";

/** Horizontal bars: magnitude per category, colored by category identity. */
export function CategoryChart({ data }: { data: CategoryTotal[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...data.map((d) => d.total), 0);

  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-slate-500">No spending in this period.</p>;
  }

  return (
    <ul className="space-y-3.5" aria-label="Spending by category">
      {data.map((d) => {
        const active = hover === d.category;
        return (
          <li
            key={d.category}
            className="group relative"
            onMouseEnter={() => setHover(d.category)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(d.category)}
            onBlur={() => setHover(null)}
            tabIndex={0}
          >
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-slate-700">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CATEGORY_STYLES[d.category].color }} aria-hidden />
                {d.category}
              </span>
              <span className="tabular-nums text-slate-900">
                {formatCurrency(d.total)}
                <span className="ml-2 inline-block w-10 text-right text-slate-400">{(d.share * 100).toFixed(0)}%</span>
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100">
              <div
                className="h-2.5 rounded-full transition-[width,opacity] duration-500"
                style={{
                  width: `${max > 0 ? Math.max((d.total / max) * 100, 1.5) : 0}%`,
                  backgroundColor: CATEGORY_STYLES[d.category].color,
                  opacity: hover && !active ? 0.45 : 1,
                }}
              />
            </div>
            {active && (
              <div className="pointer-events-none absolute -top-9 right-0 z-10 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg">
                {d.count} expense{d.count === 1 ? "" : "s"} · avg {formatCurrency(d.total / d.count)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
