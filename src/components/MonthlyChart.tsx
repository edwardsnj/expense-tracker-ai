"use client";

import { useState } from "react";
import type { MonthTotal } from "@/lib/analytics";
import { formatCompactCurrency, formatCurrency, formatMonthKey } from "@/lib/format";

const WIDTH = 600;
const HEIGHT = 240;
const PAD = { top: 16, right: 8, bottom: 28, left: 52 };
const BAR_COLOR = "#257de0";

function niceMax(value: number): number {
  if (value <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const n = value / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * exp;
}

/** Single-series vertical bars of monthly totals with a hover tooltip. */
export function MonthlyChart({ data }: { data: MonthTotal[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.total), 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotW / data.length;
  const barW = Math.min(44, slot * 0.56);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label="Monthly spending, last 6 months">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#c2c2c2" : "#e7e7e7"} strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-400 text-[11px] tabular-nums">
              {formatCompactCurrency(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const h = Math.max(plotH - (y(d.total) - PAD.top), d.total > 0 ? 2 : 0);
          const top = PAD.top + plotH - h;
          const r = Math.min(4, h / 2, barW / 2);
          // Rounded data-end (top) anchored square to the baseline.
          const path =
            h > 0
              ? `M${cx - barW / 2},${PAD.top + plotH} V${top + r} Q${cx - barW / 2},${top} ${cx - barW / 2 + r},${top} H${cx + barW / 2 - r} Q${cx + barW / 2},${top} ${cx + barW / 2},${top + r} V${PAD.top + plotH} Z`
              : "";
          return (
            <g key={d.key}>
              {path && <path d={path} fill={BAR_COLOR} opacity={hover === null || hover === i ? 1 : 0.45} className="transition-opacity" />}
              <text x={cx} y={HEIGHT - 8} textAnchor="middle" className={`text-[11px] ${hover === i ? "fill-slate-900 font-medium" : "fill-slate-500"}`}>
                {formatMonthKey(d.key)}
              </text>
              {/* Hit target larger than the mark */}
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onTouchStart={() => setHover(i)}
              />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
          style={{
            left: `${((PAD.left + slot * hover + slot / 2) / WIDTH) * 100}%`,
            top: `${(Math.max(y(data[hover].total) - 44, 0) / HEIGHT) * 100}%`,
          }}
        >
          <div className="text-slate-300">{formatMonthKey(data[hover].key, "long")}</div>
          <div className="font-semibold tabular-nums">{formatCurrency(data[hover].total)}</div>
        </div>
      )}
    </div>
  );
}
