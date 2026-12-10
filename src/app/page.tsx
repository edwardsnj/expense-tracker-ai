"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { useDeleteWithUndo } from "@/hooks/useDeleteWithUndo";
import { useExpenseModal } from "@/components/AppShell";
import { SummaryCards } from "@/components/SummaryCards";
import { CategoryChart } from "@/components/CategoryChart";
import { MonthlyChart } from "@/components/MonthlyChart";
import { ExpenseList } from "@/components/ExpenseList";
import { EmptyState } from "@/components/EmptyState";
import { DashboardSkeleton } from "@/components/Skeleton";
import { PlusIcon } from "@/components/Icons";
import { currentMonthKey, monthlyTotals, previousMonthKey, sortExpenses, sum, totalsByCategory } from "@/lib/analytics";
import { monthKey } from "@/lib/format";
import { generateSampleExpenses } from "@/lib/sampleData";
import { downloadCsv } from "@/lib/csv";

export default function DashboardPage() {
  const { expenses, isLoading, importMany } = useExpenses();
  const { openAdd, openEdit } = useExpenseModal();
  const handleDelete = useDeleteWithUndo();
  const toast = useToast();
  const [categoryRange, setCategoryRange] = useState<"month" | "all">("all");

  const stats = useMemo(() => {
    const now = new Date();
    const thisKey = currentMonthKey(now);
    const thisMonthItems = expenses.filter((e) => monthKey(e.date) === thisKey);
    const thisMonth = sum(thisMonthItems);
    return {
      thisKey,
      total: sum(expenses),
      thisMonth,
      lastMonth: sum(expenses.filter((e) => monthKey(e.date) === previousMonthKey(now))),
      dailyAverage: thisMonth / now.getDate(),
      categoriesAll: totalsByCategory(expenses),
      categoriesMonth: totalsByCategory(thisMonthItems),
      monthly: monthlyTotals(expenses, 6, now),
      recent: sortExpenses(expenses, "date-desc").slice(0, 6),
    };
  }, [expenses]);

  if (isLoading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">An overview of where your money goes.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => downloadCsv(sortExpenses(expenses, "date-desc"))}
            disabled={expenses.length === 0}
            className="btn-secondary"
          >
            Export Data
          </button>
          <button type="button" onClick={openAdd} className="btn-primary hidden sm:inline-flex lg:hidden">
            <PlusIcon width={18} height={18} /> Add expense
          </button>
        </div>
      </div>

      {expenses.length === 0 ? (
        <EmptyState
          title="No expenses yet"
          description="Add your first expense to start seeing summaries and charts, or load sample data to explore the app."
          action={
            <>
              <button type="button" onClick={openAdd} className="btn-primary">
                <PlusIcon width={18} height={18} /> Add expense
              </button>
              <button
                type="button"
                onClick={() => {
                  const sample = generateSampleExpenses();
                  importMany(sample);
                  toast(`Loaded ${sample.length} sample expenses`);
                }}
                className="btn-secondary"
              >
                Load sample data
              </button>
            </>
          }
        />
      ) : (
        <>
          <SummaryCards
            total={stats.total}
            count={expenses.length}
            thisMonth={stats.thisMonth}
            lastMonth={stats.lastMonth}
            monthKey={stats.thisKey}
            dailyAverage={stats.dailyAverage}
            topCategory={stats.categoriesAll[0]}
          />

          <div className="grid gap-6 lg:grid-cols-5">
            <section className="card p-5 lg:col-span-3">
              <h2 className="text-base font-semibold text-slate-900">Monthly spending</h2>
              <p className="text-sm text-slate-500">Last 6 months</p>
              <div className="mt-4">
                <MonthlyChart data={stats.monthly} />
              </div>
            </section>
            <section className="card p-5 lg:col-span-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">By category</h2>
                  <p className="text-sm text-slate-500">{categoryRange === "all" ? "All time" : "This month"}</p>
                </div>
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium" role="group" aria-label="Category period">
                  {(["month", "all"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={categoryRange === r}
                      onClick={() => setCategoryRange(r)}
                      className={`rounded-md px-2.5 py-1 transition ${
                        categoryRange === r ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      {r === "month" ? "Month" : "All time"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-5">
                <CategoryChart data={categoryRange === "all" ? stats.categoriesAll : stats.categoriesMonth} />
              </div>
            </section>
          </div>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Recent expenses</h2>
              <Link href="/expenses" className="text-sm font-medium text-brand-600 hover:text-brand-700">
                View all →
              </Link>
            </div>
            <ExpenseList expenses={stats.recent} onEdit={openEdit} onDelete={handleDelete} />
          </section>
        </>
      )}
    </div>
  );
}
