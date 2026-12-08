"use client";

import { CATEGORIES, type ExpenseFilters as Filters, type SortKey } from "@/lib/types";
import { toISODate, todayISO } from "@/lib/format";
import { SearchIcon, XIcon } from "./Icons";

export const EMPTY_FILTERS: Filters = { search: "", category: "All", from: "", to: "" };

interface Props {
  filters: Filters;
  onChange: (filters: Filters) => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
}

function presets(): Array<{ label: string; from: string; to: string }> {
  const now = new Date();
  const today = todayISO();
  return [
    { label: "This month", from: toISODate(new Date(now.getFullYear(), now.getMonth(), 1)), to: today },
    {
      label: "Last month",
      from: toISODate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      to: toISODate(new Date(now.getFullYear(), now.getMonth(), 0)),
    },
    { label: "Last 30 days", from: toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)), to: today },
    { label: "This year", from: `${now.getFullYear()}-01-01`, to: today },
  ];
}

export function ExpenseFilters({ filters, onChange, sort, onSortChange }: Props) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value });
  const isFiltered = filters.search !== "" || filters.category !== "All" || filters.from !== "" || filters.to !== "";
  const rangeInvalid = filters.from && filters.to && filters.from > filters.to;

  return (
    <div className="card space-y-4 p-4">
      <div className="grid gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" width={18} height={18} />
          <input
            type="search"
            aria-label="Search expenses"
            placeholder="Search description, category, amount…"
            value={filters.search}
            onChange={(e) => set("search", e.target.value)}
            className="input pl-10"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) => set("category", e.target.value as Filters["category"])}
          className="input md:col-span-3"
        >
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select aria-label="Sort expenses" value={sort} onChange={(e) => onSortChange(e.target.value as SortKey)} className="input md:col-span-4">
          <option value="date-desc">Newest first</option>
          <option value="date-asc">Oldest first</option>
          <option value="amount-desc">Highest amount</option>
          <option value="amount-asc">Lowest amount</option>
        </select>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">From</span>
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => set("from", e.target.value)}
              className={`input ${rangeInvalid ? "border-rose-300" : ""}`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">To</span>
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => set("to", e.target.value)}
              className={`input ${rangeInvalid ? "border-rose-300" : ""}`}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {presets().map((p) => {
            const active = filters.from === p.from && filters.to === p.to;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange({ ...filters, from: p.from, to: p.to })}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                  active ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {p.label}
              </button>
            );
          })}
          {isFiltered && (
            <button
              type="button"
              onClick={() => onChange(EMPTY_FILTERS)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <XIcon width={14} height={14} /> Clear filters
            </button>
          )}
        </div>
      </div>
      {rangeInvalid && <p className="error-text">“From” date is after “To” date — no expenses will match.</p>}
    </div>
  );
}
