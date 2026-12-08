"use client";

import { useState } from "react";
import type { Expense } from "@/lib/types";
import { CATEGORY_STYLES } from "@/lib/categories";
import { formatCurrency, formatDate } from "@/lib/format";
import { CategoryBadge } from "./CategoryBadge";
import { PencilIcon, TrashIcon } from "./Icons";

interface Props {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
  pageSize?: number;
  compact?: boolean;
}

export function ExpenseList({ expenses, onEdit, onDelete, pageSize = 50, compact = false }: Props) {
  const [visible, setVisible] = useState(pageSize);
  const shown = expenses.slice(0, visible);

  return (
    <div>
      {/* Desktop table */}
      <div className={`card hidden overflow-hidden ${compact ? "" : "md:block"}`}>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/60 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3 font-medium">Date</th>
              <th scope="col" className="px-5 py-3 font-medium">Description</th>
              <th scope="col" className="px-5 py-3 font-medium">Category</th>
              <th scope="col" className="px-5 py-3 text-right font-medium">Amount</th>
              <th scope="col" className="w-24 px-5 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((e) => (
              <tr key={e.id} className="group transition-colors hover:bg-slate-50/70">
                <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">{formatDate(e.date)}</td>
                <td className="max-w-xs truncate px-5 py-3.5 font-medium text-slate-900" title={e.description}>{e.description}</td>
                <td className="px-5 py-3.5"><CategoryBadge category={e.category} /></td>
                <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold tabular-nums text-slate-900">{formatCurrency(e.amount)}</td>
                <td className="px-5 py-3.5">
                  <RowActions expense={e} onEdit={onEdit} onDelete={onDelete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile / compact cards */}
      <ul className={`card divide-y divide-slate-100 ${compact ? "" : "md:hidden"}`}>
        {shown.map((e) => (
          <li key={e.id} className="flex items-center gap-3 px-4 py-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
              style={{ backgroundColor: `${CATEGORY_STYLES[e.category].color}1f` }}
              aria-hidden
            >
              {CATEGORY_STYLES[e.category].icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900">{e.description}</p>
              <p className="text-xs text-slate-500">
                {formatDate(e.date)} · {e.category}
              </p>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-sm font-semibold tabular-nums text-slate-900">{formatCurrency(e.amount)}</span>
              <RowActions expense={e} onEdit={onEdit} onDelete={onDelete} small />
            </div>
          </li>
        ))}
      </ul>

      {expenses.length > visible && (
        <div className="mt-4 flex justify-center">
          <button type="button" onClick={() => setVisible((v) => v + pageSize)} className="btn-secondary">
            Show more ({expenses.length - visible} remaining)
          </button>
        </div>
      )}
    </div>
  );
}

function RowActions({
  expense,
  onEdit,
  onDelete,
  small = false,
}: {
  expense: Expense;
  onEdit: (e: Expense) => void;
  onDelete: (e: Expense) => void;
  small?: boolean;
}) {
  const size = small ? 15 : 17;
  const btn = `rounded-md ${small ? "p-1" : "p-1.5"} text-slate-400 transition hover:bg-slate-100`;
  return (
    <div className="flex justify-end gap-1">
      <button type="button" onClick={() => onEdit(expense)} aria-label={`Edit ${expense.description}`} className={`${btn} hover:text-brand-600`}>
        <PencilIcon width={size} height={size} />
      </button>
      <button type="button" onClick={() => onDelete(expense)} aria-label={`Delete ${expense.description}`} className={`${btn} hover:text-rose-600`}>
        <TrashIcon width={size} height={size} />
      </button>
    </div>
  );
}
