"use client";

import type { ReactNode } from "react";
import { CATEGORY_STYLES } from "@/lib/categories";
import {
  DATE_PRESETS,
  EXPORT_FORMAT_ORDER,
  EXPORT_FORMATS,
  activePresetId,
  type ExportErrors,
  type ExportOptions,
} from "@/lib/export";
import { CATEGORIES, type Category, type SortKey } from "@/lib/types";
import { CheckIcon } from "../Icons";

interface Props {
  options: ExportOptions;
  onChange: (patch: Partial<ExportOptions>) => void;
  categoryCounts: Record<Category, number>;
  filenameIsCustom: boolean;
  onFilenameChange: (value: string) => void;
  onFilenameReset: () => void;
  errors: ExportErrors;
  disabled: boolean;
}

const SORT_LABELS: Record<SortKey, string> = {
  "date-desc": "Date, newest first",
  "date-asc": "Date, oldest first",
  "amount-desc": "Amount, highest first",
  "amount-asc": "Amount, lowest first",
};

export function ExportOptionsPanel({
  options,
  onChange,
  categoryCounts,
  filenameIsCustom,
  onFilenameChange,
  onFilenameReset,
  errors,
  disabled,
}: Props) {
  const preset = activePresetId(options.from, options.to);
  const extension = EXPORT_FORMATS[options.format].extension;
  const selected = new Set(options.categories);

  const toggleCategory = (c: Category) => {
    const next = selected.has(c) ? options.categories.filter((x) => x !== c) : [...options.categories, c];
    // Keep the canonical order so filenames and metadata are stable.
    onChange({ categories: CATEGORIES.filter((x) => next.includes(x)) });
  };

  return (
    <fieldset disabled={disabled} className="space-y-7 disabled:opacity-70">
      <Section step={1} title="Format">
        <div role="radiogroup" aria-label="Export format" className="grid grid-cols-3 gap-2">
          {EXPORT_FORMAT_ORDER.map((id) => {
            const spec = EXPORT_FORMATS[id];
            const active = options.format === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                data-autofocus={active ? true : undefined}
                onClick={() => onChange({ format: id })}
                className={`relative rounded-xl border px-3 py-2.5 text-left transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20 ${
                  active ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span className={`block text-sm font-semibold ${active ? "text-brand-700" : "text-slate-900"}`}>{spec.label}</span>
                <span className="block font-mono text-[11px] text-slate-500">.{spec.extension}</span>
                {active && (
                  <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-white">
                    <CheckIcon width={11} height={11} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-500">{EXPORT_FORMATS[options.format].description}</p>
      </Section>

      <Section step={2} title="Date range">
        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Date presets">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={preset === p.id}
              onClick={() => onChange(p.range(new Date()))}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                preset === p.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="export-from" className="label">
              Start date
            </label>
            <input
              id="export-from"
              type="date"
              className="input"
              value={options.from}
              max={options.to || undefined}
              onChange={(e) => onChange({ from: e.target.value })}
              aria-invalid={!!errors.range}
            />
          </div>
          <div>
            <label htmlFor="export-to" className="label">
              End date
            </label>
            <input
              id="export-to"
              type="date"
              className="input"
              value={options.to}
              min={options.from || undefined}
              onChange={(e) => onChange({ to: e.target.value })}
              aria-invalid={!!errors.range}
            />
          </div>
        </div>
        {errors.range && <p className="error-text">{errors.range}</p>}
      </Section>

      <Section
        step={3}
        title="Categories"
        aside={
          <span className="flex gap-3 text-xs font-medium">
            <button type="button" className="text-brand-600 hover:text-brand-700" onClick={() => onChange({ categories: [...CATEGORIES] })}>
              Select all
            </button>
            <button type="button" className="text-slate-500 hover:text-slate-700" onClick={() => onChange({ categories: [] })}>
              Clear
            </button>
          </span>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((c) => {
            const on = selected.has(c);
            return (
              <label
                key={c}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-500/20 ${
                  on ? "border-slate-300 bg-white" : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleCategory(c)} />
                <span
                  aria-hidden
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    on ? "border-transparent text-white" : "border-slate-300 bg-white"
                  }`}
                  style={on ? { backgroundColor: CATEGORY_STYLES[c].color } : undefined}
                >
                  {on && <CheckIcon width={11} height={11} strokeWidth={3} />}
                </span>
                <span className={`min-w-0 flex-1 truncate font-medium ${on ? "text-slate-800" : ""}`}>{c}</span>
                <span className="text-xs tabular-nums text-slate-400">{categoryCounts[c]}</span>
              </label>
            );
          })}
        </div>
        {errors.categories && <p className="error-text">{errors.categories}</p>}
      </Section>

      <Section step={4} title="Refine">
        <div className="space-y-3">
          <div>
            <label htmlFor="export-search" className="label">
              Description or amount contains
            </label>
            <input
              id="export-search"
              type="search"
              className="input"
              placeholder="e.g. coffee"
              value={options.search}
              onChange={(e) => onChange({ search: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="export-sort" className="label">
              Sort rows by
            </label>
            <select id="export-sort" className="input" value={options.sort} onChange={(e) => onChange({ sort: e.target.value as SortKey })}>
              {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                <option key={k} value={k}>
                  {SORT_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Section>

      <Section
        step={5}
        title="File name"
        aside={
          filenameIsCustom && (
            <button type="button" className="text-xs font-medium text-brand-600 hover:text-brand-700" onClick={onFilenameReset}>
              Use suggested
            </button>
          )
        }
      >
        <div
          className={`flex rounded-lg border bg-white shadow-sm transition focus-within:ring-4 ${
            errors.filename ? "border-rose-400 focus-within:ring-rose-500/15" : "border-slate-300 focus-within:border-brand-500 focus-within:ring-brand-500/15"
          }`}
        >
          <input
            id="export-filename"
            aria-label="File name"
            className="min-w-0 flex-1 rounded-l-lg bg-transparent px-3 py-2 text-sm text-slate-900 outline-none"
            value={options.filename}
            onChange={(e) => onFilenameChange(e.target.value)}
            spellCheck={false}
            aria-invalid={!!errors.filename}
          />
          <span className="flex items-center rounded-r-lg border-l border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-500">
            .{extension}
          </span>
        </div>
        {errors.filename ? (
          <p className="error-text">{errors.filename}</p>
        ) : (
          <p className="mt-1.5 text-xs text-slate-500">
            {filenameIsCustom ? "Characters that aren't allowed in file names are removed." : "Suggested from the date range. Edit to customize."}
          </p>
        )}
      </Section>
    </fieldset>
  );
}

function Section({ step, title, aside, children }: { step: number; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-500">
            {step}
          </span>
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
