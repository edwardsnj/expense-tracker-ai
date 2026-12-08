"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { CATEGORIES, type Category, type Expense, type ExpenseInput } from "@/lib/types";
import { CATEGORY_STYLES } from "@/lib/categories";
import { todayISO } from "@/lib/format";

interface ExpenseFormProps {
  initial?: Expense;
  onSubmit: (input: ExpenseInput) => void;
  onCancel: () => void;
}

type Errors = Partial<Record<"date" | "amount" | "category" | "description", string>>;

const MAX_AMOUNT = 1_000_000;
const MAX_DESCRIPTION = 120;

function validate(values: { date: string; amount: string; category: string; description: string }): Errors {
  const errors: Errors = {};
  const today = todayISO();

  if (!values.date) errors.date = "Please choose a date.";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || Number.isNaN(Date.parse(values.date)))
    errors.date = "Enter a valid date.";
  else if (values.date > today) errors.date = "Date can't be in the future.";
  else if (values.date < "2000-01-01") errors.date = "Date must be after Jan 1, 2000.";

  const trimmedAmount = values.amount.trim();
  const amount = Number(trimmedAmount);
  if (!trimmedAmount) errors.amount = "Please enter an amount.";
  else if (!/^\d+(\.\d{1,2})?$/.test(trimmedAmount)) errors.amount = "Use a positive number with up to 2 decimals.";
  else if (amount <= 0) errors.amount = "Amount must be greater than $0.";
  else if (amount > MAX_AMOUNT) errors.amount = "Amount must be under $1,000,000.";

  if (!(CATEGORIES as readonly string[]).includes(values.category)) errors.category = "Pick a category.";

  const desc = values.description.trim();
  if (!desc) errors.description = "Please add a short description.";
  else if (desc.length > MAX_DESCRIPTION) errors.description = `Keep it under ${MAX_DESCRIPTION} characters.`;

  return errors;
}

export function ExpenseForm({ initial, onSubmit, onCancel }: ExpenseFormProps) {
  const [values, setValues] = useState({
    date: initial?.date ?? todayISO(),
    amount: initial ? initial.amount.toFixed(2) : "",
    category: (initial?.category ?? "Food") as string,
    description: initial?.description ?? "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const errors = validate(values);
  const showError = (field: keyof Errors) => (touched[field] || submitted) && errors[field];

  const set = (field: keyof typeof values, value: string) => setValues((v) => ({ ...v, [field]: value }));
  const blur = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    onSubmit({
      date: values.date,
      amount: Math.round(Number(values.amount) * 100) / 100,
      category: values.category as Category,
      description: values.description.trim(),
    });
  };

  const inputClass = (field: keyof Errors) =>
    `input ${showError(field) ? "border-rose-300 focus:border-rose-500 focus:ring-rose-500/20" : ""}`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div>
        <label htmlFor="amount" className="label">
          Amount
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">$</span>
          <input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={values.amount}
            onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, ""))}
            onBlur={() => blur("amount")}
            aria-invalid={!!showError("amount")}
            aria-describedby="amount-error"
            className={`${inputClass("amount")} pl-7 text-lg font-semibold tabular-nums`}
          />
        </div>
        {showError("amount") && (
          <p id="amount-error" className="error-text">
            {errors.amount}
          </p>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="date" className="label">
            Date
          </label>
          <input
            id="date"
            type="date"
            max={todayISO()}
            min="2000-01-01"
            value={values.date}
            onChange={(e) => set("date", e.target.value)}
            onBlur={() => blur("date")}
            aria-invalid={!!showError("date")}
            className={inputClass("date")}
          />
          {showError("date") && <p className="error-text">{errors.date}</p>}
        </div>
        <div>
          <label htmlFor="category" className="label">
            Category
          </label>
          <select
            id="category"
            value={values.category}
            onChange={(e) => set("category", e.target.value)}
            onBlur={() => blur("category")}
            className={inputClass("category")}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_STYLES[c].icon} {c}
              </option>
            ))}
          </select>
          {showError("category") && <p className="error-text">{errors.category}</p>}
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="description" className="label">
            Description
          </label>
          <span className={`text-xs ${values.description.length > MAX_DESCRIPTION ? "text-rose-600" : "text-slate-400"}`}>
            {values.description.length}/{MAX_DESCRIPTION}
          </span>
        </div>
        <input
          id="description"
          placeholder="e.g. Weekly groceries"
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          onBlur={() => blur("description")}
          aria-invalid={!!showError("description")}
          className={inputClass("description")}
        />
        {showError("description") && <p className="error-text">{errors.description}</p>}
      </div>

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Saving…" : initial ? "Save changes" : "Add expense"}
        </button>
      </div>
    </form>
  );
}
