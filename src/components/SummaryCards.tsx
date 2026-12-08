import type { ReactNode } from "react";
import { CATEGORY_STYLES } from "@/lib/categories";
import { formatCurrency, formatMonthKey } from "@/lib/format";
import type { CategoryTotal } from "@/lib/analytics";
import { CalendarIcon, TagIcon, TrendIcon, WalletIcon } from "./Icons";

interface SummaryCardsProps {
  total: number;
  count: number;
  thisMonth: number;
  lastMonth: number;
  monthKey: string;
  dailyAverage: number;
  topCategory?: CategoryTotal;
}

function Card({ label, icon, value, footer }: { label: string; icon: ReactNode; value: ReactNode; footer: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-500">{icon}</span>
      </div>
      <p className="mt-3 truncate text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
      <div className="mt-1 text-sm text-slate-500">{footer}</div>
    </div>
  );
}

export function SummaryCards({ total, count, thisMonth, lastMonth, monthKey, dailyAverage, topCategory }: SummaryCardsProps) {
  const change = lastMonth > 0 ? (thisMonth - lastMonth) / lastMonth : null;
  // For spending, going *down* is the good direction.
  const changeEl =
    change === null ? (
      <span>No data for last month</span>
    ) : (
      <span>
        <span className={change > 0 ? "font-medium text-rose-600" : "font-medium text-emerald-700"}>
          {change > 0 ? "▲" : "▼"} {Math.abs(change * 100).toFixed(0)}%
        </span>{" "}
        vs last month
      </span>
    );

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card
        label="Total spending"
        icon={<WalletIcon />}
        value={formatCurrency(total)}
        footer={`${count} expense${count === 1 ? "" : "s"} recorded`}
      />
      <Card label={`This month · ${formatMonthKey(monthKey, "long")}`} icon={<CalendarIcon />} value={formatCurrency(thisMonth)} footer={changeEl} />
      <Card label="Daily average" icon={<TrendIcon />} value={formatCurrency(dailyAverage)} footer="This month so far" />
      <Card
        label="Top category"
        icon={<TagIcon />}
        value={
          topCategory ? (
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_STYLES[topCategory.category].color }} />
              {topCategory.category}
            </span>
          ) : (
            "—"
          )
        }
        footer={topCategory ? `${formatCurrency(topCategory.total)} · ${(topCategory.share * 100).toFixed(0)}% of total` : "No expenses yet"}
      />
    </div>
  );
}
