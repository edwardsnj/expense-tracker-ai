"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { useToast } from "@/hooks/useToast";
import {
  DEFAULT_EXPORT_OPTIONS,
  EXPORT_FORMATS,
  buildExport,
  downloadBlob,
  fullFilename,
  selectForExport,
  selectInRange,
  suggestFilename,
  summarize,
  validateExport,
  type ExportOptions,
} from "@/lib/export";
import { formatCurrency } from "@/lib/format";
import { CATEGORIES, type Category } from "@/lib/types";
import { Drawer } from "../Drawer";
import { DownloadIcon, FileTextIcon, SpinnerIcon } from "../Icons";
import { ExportOptionsPanel } from "./ExportOptionsPanel";
import { ExportPreview } from "./ExportPreview";

export type ExportPreset = Partial<Omit<ExportOptions, "filename">>;

interface Props {
  open: boolean;
  initial?: ExportPreset;
  onClose: () => void;
}

/** Let React paint the busy state before synchronous file generation blocks the thread. */
const nextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

export function ExportDrawer({ open, initial, onClose }: Props) {
  const { expenses } = useExpenses();
  const toast = useToast();
  const [base, setBase] = useState<Omit<ExportOptions, "filename">>(() => ({ ...DEFAULT_EXPORT_OPTIONS, ...initial }));
  // null = follow the suggested name as the date range changes.
  const [customFilename, setCustomFilename] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const exportRef = useRef<() => void>(() => {});

  const options: ExportOptions = { ...base, filename: customFilename ?? suggestFilename(base.from, base.to) };
  const spec = EXPORT_FORMATS[options.format];

  const inRange = useMemo(() => selectInRange(expenses, base), [expenses, base]);
  const rows = useMemo(() => selectForExport(expenses, base), [expenses, base]);
  const summary = useMemo(() => summarize(rows), [rows]);
  const categoryCounts = useMemo(() => {
    const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
    for (const e of inRange) counts[e.category]++;
    return counts;
  }, [inRange]);

  const errors = validateExport(options, spec.extension);
  const hasErrors = Object.keys(errors).length > 0;
  const canExport = !busy && !hasErrors && rows.length > 0;

  const handleExport = async () => {
    if (!canExport) return;
    setBusy(true);
    setFailure(null);
    try {
      await nextPaint();
      const { blob, filename } = buildExport(rows, options);
      downloadBlob(blob, filename);
      toast(`Exported ${rows.length} ${rows.length === 1 ? "expense" : "expenses"} to ${filename}`);
      onClose();
    } catch (err) {
      console.error(err);
      setFailure("The file couldn't be generated. Try again, or choose a different format.");
    } finally {
      setBusy(false);
    }
  };
  exportRef.current = handleExport;

  // Ctrl/Cmd + Enter exports from anywhere in the drawer.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        exportRef.current();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const blockedReason = rows.length === 0 ? "Nothing to export" : hasErrors ? "Fix the highlighted options" : null;

  return (
    <Drawer
      open={open}
      title="Export expenses"
      description="Choose a format, narrow down the data, and check the preview before downloading."
      onClose={onClose}
      locked={busy}
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5 text-sm" aria-live="polite">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200">
              <FileTextIcon width={16} height={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-900">{errors.filename ? "—" : fullFilename(options)}</p>
              <p className="text-xs text-slate-500">
                {failure ? (
                  <span className="text-rose-600">{failure}</span>
                ) : (
                  <>
                    {rows.length.toLocaleString()} {rows.length === 1 ? "record" : "records"} · {formatCurrency(summary.total)} · {spec.label}
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {blockedReason && !busy && <span className="mr-1 hidden text-xs text-slate-500 md:inline">{blockedReason}</span>}
            <button type="button" onClick={onClose} disabled={busy} className="btn-secondary flex-1 sm:flex-none">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={!canExport}
              aria-busy={busy}
              className="btn-primary min-w-[10.5rem] flex-1 sm:flex-none"
              title="Export (Ctrl+Enter)"
            >
              {busy ? (
                <>
                  <SpinnerIcon width={16} height={16} /> Generating {spec.label}…
                </>
              ) : (
                <>
                  <DownloadIcon width={16} height={16} /> Export {spec.label}
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      <div className="grid lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="border-b border-slate-200 px-5 py-5 sm:px-6 lg:border-b-0 lg:border-r">
          <ExportOptionsPanel
            options={options}
            onChange={(patch) => setBase((b) => ({ ...b, ...patch }))}
            categoryCounts={categoryCounts}
            filenameIsCustom={customFilename !== null}
            onFilenameChange={setCustomFilename}
            onFilenameReset={() => setCustomFilename(null)}
            errors={errors}
            disabled={busy}
          />
        </div>
        <div className="min-w-0 px-5 py-5 sm:px-6">
          <ExportPreview rows={rows} options={options} summary={summary} totalAvailable={expenses.length} />
        </div>
      </div>
    </Drawer>
  );
}
