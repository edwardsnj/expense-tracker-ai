"use client";

import { useMemo, useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { useDeleteWithUndo } from "@/hooks/useDeleteWithUndo";
import { useExpenseModal } from "@/components/AppShell";
import { EMPTY_FILTERS, ExpenseFilters } from "@/components/ExpenseFilters";
import { ExpenseList } from "@/components/ExpenseList";
import { EmptyState } from "@/components/EmptyState";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ListSkeleton } from "@/components/Skeleton";
import { DownloadIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import { filterExpenses, sortExpenses, sum } from "@/lib/analytics";
import { downloadCsv } from "@/lib/csv";
import { formatCurrency } from "@/lib/format";
import type { ExpenseFilters as Filters, SortKey } from "@/lib/types";

export default function ExpensesPage() {
  const { expenses, isLoading, clearAll } = useExpenses();
  const { openAdd, openEdit } = useExpenseModal();
  const handleDelete = useDeleteWithUndo();
  const toast = useToast();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>("date-desc");
  const [confirmClear, setConfirmClear] = useState(false);

  const visible = useMemo(() => sortExpenses(filterExpenses(expenses, filters), sort), [expenses, filters, sort]);
  const visibleTotal = useMemo(() => sum(visible), [visible]);

  const handleExport = () => {
    if (visible.length === 0) {
      toast("Nothing to export with the current filters", { variant: "error" });
      return;
    }
    try {
      downloadCsv(visible);
      toast(`Exported ${visible.length} expense${visible.length === 1 ? "" : "s"} to CSV`);
    } catch (err) {
      console.error(err);
      toast("Export failed. Please try again.", { variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Expenses</h1>
          <p className="mt-1 text-sm text-slate-500">Search, filter, edit and export your expenses.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleExport} disabled={isLoading || expenses.length === 0} className="btn-secondary">
            <DownloadIcon width={18} height={18} /> Export CSV
          </button>
          <button type="button" onClick={openAdd} className="btn-primary hidden sm:inline-flex lg:hidden">
            <PlusIcon width={18} height={18} /> Add expense
          </button>
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton />
      ) : expenses.length === 0 ? (
        <EmptyState
          title="No expenses yet"
          description="Expenses you add will appear here. Use the Add expense button to get started."
          action={
            <button type="button" onClick={openAdd} className="btn-primary">
              <PlusIcon width={18} height={18} /> Add expense
            </button>
          }
        />
      ) : (
        <>
          <ExpenseFilters filters={filters} onChange={setFilters} sort={sort} onSortChange={setSort} />

          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <p className="text-slate-500">
              Showing <span className="font-medium text-slate-900">{visible.length}</span> of {expenses.length} expenses
            </p>
            <p className="text-slate-500">
              Total: <span className="font-semibold tabular-nums text-slate-900">{formatCurrency(visibleTotal)}</span>
            </p>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="No matching expenses"
              description="Try a different search term, category, or date range."
              action={
                <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="btn-secondary">
                  Clear filters
                </button>
              }
            />
          ) : (
            <ExpenseList key={JSON.stringify(filters) + sort} expenses={visible} onEdit={openEdit} onDelete={handleDelete} />
          )}

          <div className="flex justify-end pt-4">
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-rose-600"
            >
              <TrashIcon width={16} height={16} /> Delete all expenses
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Delete all expenses?"
        message={`This permanently removes all ${expenses.length} expenses from this browser. Consider exporting a CSV first. This can't be undone.`}
        confirmLabel="Delete everything"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAll();
          setConfirmClear(false);
          setFilters(EMPTY_FILTERS);
          toast("All expenses deleted", { variant: "info" });
        }}
      />
    </div>
  );
}
