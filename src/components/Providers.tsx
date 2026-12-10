"use client";

import type { ReactNode } from "react";
import { CloudProvider } from "@/hooks/useCloud";
import { ExpensesProvider } from "@/hooks/useExpenses";
import { ToastProvider } from "@/hooks/useToast";
import { AppShell } from "./AppShell";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <ExpensesProvider>
        <CloudProvider>
          <AppShell>{children}</AppShell>
        </CloudProvider>
      </ExpensesProvider>
    </ToastProvider>
  );
}
