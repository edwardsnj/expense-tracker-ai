"use client";

import { useCallback } from "react";
import type { Expense } from "@/lib/types";
import { useExpenses } from "./useExpenses";
import { useToast } from "./useToast";

export function useDeleteWithUndo() {
  const { deleteExpense, restoreExpense } = useExpenses();
  const toast = useToast();
  return useCallback(
    (expense: Expense) => {
      const removed = deleteExpense(expense.id);
      if (!removed) return;
      toast(`Deleted “${removed.description}”`, {
        variant: "info",
        action: { label: "Undo", onClick: () => restoreExpense(removed) },
      });
    },
    [deleteExpense, restoreExpense, toast],
  );
}
