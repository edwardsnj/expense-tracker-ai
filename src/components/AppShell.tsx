"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { Expense, ExpenseInput } from "@/lib/types";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import { formatCurrency } from "@/lib/format";
import { ExpenseForm } from "./ExpenseForm";
import { Modal } from "./Modal";
import { DashboardIcon, ListIcon, PlusIcon, ShareIcon, WalletIcon } from "./Icons";
import { ExportComposer, type ComposerPreset } from "./cloud/ExportComposer";
import { SyncBadge } from "./cloud/bits";

interface ExpenseModalContextValue {
  openAdd: () => void;
  openEdit: (expense: Expense) => void;
  /** Open the Share & export composer, optionally with a template or destination chosen. */
  openShare: (preset?: ComposerPreset) => void;
}

const ExpenseModalContext = createContext<ExpenseModalContextValue | null>(null);

export function useExpenseModal(): ExpenseModalContextValue {
  const ctx = useContext(ExpenseModalContext);
  if (!ctx) throw new Error("useExpenseModal must be used within AppShell");
  return ctx;
}

const NAV = [
  { href: "/", label: "Dashboard", Icon: DashboardIcon },
  { href: "/expenses", label: "Expenses", Icon: ListIcon },
  { href: "/export", label: "Share & export", Icon: ShareIcon },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { addExpense, updateExpense, error } = useExpenses();
  const toast = useToast();
  const [modal, setModal] = useState<{ open: boolean; editing?: Expense; key: number }>({ open: false, key: 0 });

  const openAdd = useCallback(() => setModal((m) => ({ open: true, editing: undefined, key: m.key + 1 })), []);
  const openEdit = useCallback((expense: Expense) => setModal((m) => ({ open: true, editing: expense, key: m.key + 1 })), []);
  const close = useCallback(() => setModal((m) => ({ ...m, open: false })), []);
  const [share, setShare] = useState<{ open: boolean; preset?: ComposerPreset; key: number }>({ open: false, key: 0 });
  const openShare = useCallback((preset?: ComposerPreset) => setShare((s) => ({ open: true, preset, key: s.key + 1 })), []);
  const closeShare = useCallback(() => setShare((s) => ({ ...s, open: false })), []);

  const handleSubmit = (input: ExpenseInput) => {
    if (modal.editing) {
      updateExpense(modal.editing.id, input);
      toast("Expense updated");
    } else {
      addExpense(input);
      toast(`Added ${formatCurrency(input.amount)} for ${input.description}`);
    }
    close();
  };

  // Share links are viewed by people without the app's data, so they get a bare page.
  if (pathname?.startsWith("/share")) return <>{children}</>;

  return (
    <ExpenseModalContext.Provider value={{ openAdd, openEdit, openShare }}>
      <div className="min-h-screen lg:flex">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex lg:sticky lg:top-0 lg:h-screen">
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <WalletIcon />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">Ledgerly</span>
          </div>
          <button type="button" onClick={openAdd} className="btn-primary mt-8 w-full">
            <PlusIcon width={18} height={18} /> Add expense
          </button>
          <nav className="mt-6 space-y-1">
            {NAV.map(({ href, label, Icon }) => {
              const active = pathname === href || (href !== "/" && pathname?.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon /> {label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto space-y-2">
            <SyncBadge />
            <p className="px-2 text-xs text-slate-400">Data is stored privately in this browser.</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile header */}
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <WalletIcon width={18} height={18} />
              </span>
              <span className="font-semibold text-slate-900">Ledgerly</span>
            </div>
            <SyncBadge compact />
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
            {error && (
              <div role="alert" className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
            {children}
          </main>
        </div>

        {/* Mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {NAV.slice(0, 1).map(({ href, label, Icon }) => (
            <MobileNavLink key={href} href={href} label={label} active={pathname === href} Icon={Icon} />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={openAdd}
              aria-label="Add expense"
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/30 transition hover:bg-brand-700 active:scale-95"
            >
              <PlusIcon width={26} height={26} />
            </button>
          </div>
          {NAV.slice(1, 2).map(({ href, label, Icon }) => (
            <MobileNavLink key={href} href={href} label={label} active={pathname === href} Icon={Icon} />
          ))}
        </nav>
      </div>

      <Modal open={modal.open} title={modal.editing ? "Edit expense" : "Add expense"} onClose={close}>
        <ExpenseForm key={modal.key} initial={modal.editing} onSubmit={handleSubmit} onCancel={close} />
      </Modal>
      {share.open && <ExportComposer key={share.key} preset={share.preset} onClose={closeShare} />}
    </ExpenseModalContext.Provider>
  );
}

function MobileNavLink({
  href,
  label,
  active,
  Icon,
}: {
  href: string;
  label: string;
  active: boolean;
  Icon: (typeof NAV)[number]["Icon"];
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${active ? "text-brand-600" : "text-slate-500"}`}
    >
      <Icon /> {label}
    </Link>
  );
}
