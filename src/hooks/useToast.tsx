"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";

type ToastVariant = "success" | "error" | "info";

interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: { label: string; onClick: () => void };
}

type ShowToast = (message: string, options?: { variant?: ToastVariant; action?: Toast["action"] }) => void;

const ToastContext = createContext<ShowToast | null>(null);

const VARIANT_STYLES: Record<ToastVariant, { ring: string; icon: string; iconClass: string }> = {
  success: { ring: "ring-emerald-200", icon: "✓", iconClass: "bg-emerald-100 text-emerald-700" },
  error: { ring: "ring-rose-200", icon: "!", iconClass: "bg-rose-100 text-rose-700" },
  info: { ring: "ring-slate-200", icon: "i", iconClass: "bg-slate-100 text-slate-700" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback<ShowToast>(
    (message, options) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant: options?.variant ?? "success", action: options?.action }]);
      setTimeout(() => dismiss(id), options?.action ? 6000 : 3500);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6"
      >
        {toasts.map((t) => {
          const s = VARIANT_STYLES[t.variant];
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex w-full max-w-sm animate-slide-in items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-lg ring-1 ${s.ring}`}
            >
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${s.iconClass}`}>
                {s.icon}
              </span>
              <p className="flex-1 text-sm text-slate-700">{t.message}</p>
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    dismiss(t.id);
                  }}
                  className="text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  {t.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-600"
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
