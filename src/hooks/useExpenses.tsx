"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Expense, ExpenseInput } from "@/lib/types";
import { createId, loadExpenses, saveExpenses } from "@/lib/storage";

interface ExpensesContextValue {
  expenses: Expense[];
  isLoading: boolean;
  error: string | null;
  addExpense: (input: ExpenseInput) => Expense;
  updateExpense: (id: string, input: ExpenseInput) => void;
  deleteExpense: (id: string) => Expense | undefined;
  restoreExpense: (expense: Expense) => void;
  importMany: (inputs: ExpenseInput[]) => void;
  clearAll: () => void;
}

const ExpensesContext = createContext<ExpensesContextValue | null>(null);

export function ExpensesProvider({ children }: { children: ReactNode }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Skip the first save after hydration so a failed/partial load never overwrites stored data.
  const skipNextSave = useRef(true);

  useEffect(() => {
    try {
      setExpenses(loadExpenses());
    } catch (err) {
      console.error(err);
      setError("Your saved expenses couldn't be read. New changes will overwrite the corrupted data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    try {
      saveExpenses(expenses);
    } catch (err) {
      console.error(err);
      setError("Couldn't save to browser storage. It may be full or disabled (e.g. private browsing).");
    }
  }, [expenses, isLoading]);

  // Keep multiple tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith("expense-tracker:")) {
        try {
          skipNextSave.current = true;
          setExpenses(loadExpenses());
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const addExpense = useCallback((input: ExpenseInput) => {
    const now = new Date().toISOString();
    const expense: Expense = { ...input, id: createId(), createdAt: now, updatedAt: now };
    setExpenses((prev) => [expense, ...prev]);
    return expense;
  }, []);

  const updateExpense = useCallback((id: string, input: ExpenseInput) => {
    const now = new Date().toISOString();
    setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, ...input, updatedAt: now } : e)));
  }, []);

  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;

  const deleteExpense = useCallback((id: string) => {
    const removed = expensesRef.current.find((e) => e.id === id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    return removed;
  }, []);

  const restoreExpense = useCallback((expense: Expense) => {
    setExpenses((prev) => (prev.some((e) => e.id === expense.id) ? prev : [expense, ...prev]));
  }, []);

  const importMany = useCallback((inputs: ExpenseInput[]) => {
    const now = new Date().toISOString();
    setExpenses((prev) => [
      ...inputs.map((input) => ({ ...input, id: createId(), createdAt: now, updatedAt: now })),
      ...prev,
    ]);
  }, []);

  const clearAll = useCallback(() => setExpenses([]), []);

  const value = useMemo(
    () => ({
      expenses,
      isLoading,
      error,
      addExpense,
      updateExpense,
      deleteExpense,
      restoreExpense,
      importMany,
      clearAll,
    }),
    [expenses, isLoading, error, addExpense, updateExpense, deleteExpense, restoreExpense, importMany, clearAll],
  );

  return <ExpensesContext.Provider value={value}>{children}</ExpensesContext.Provider>;
}

export function useExpenses(): ExpensesContextValue {
  const ctx = useContext(ExpensesContext);
  if (!ctx) throw new Error("useExpenses must be used within an ExpensesProvider");
  return ctx;
}
