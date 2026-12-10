"use client";

import { useState } from "react";
import { useCloud, type ScheduleInput } from "@/hooks/useCloud";
import { DESTINATIONS, isValidEmailList } from "@/lib/cloud/providers";
import { WEEKDAYS, describeSchedule, nextRun } from "@/lib/cloud/schedule";
import { TEMPLATES, TEMPLATE_ORDER } from "@/lib/cloud/templates";
import type { Frequency, Schedule } from "@/lib/cloud/types";
import { Modal } from "../Modal";

type ScheduleDestination = Schedule["destination"];
const SCHEDULE_DESTINATIONS: ScheduleDestination[] = ["email", "google-sheets", "google-drive", "dropbox", "onedrive", "slack"];

export const RECIPES: { title: string; description: string; input: ScheduleInput }[] = [
  {
    title: "Weekly backup to Dropbox",
    description: "Full JSON backup every Sunday night, keeping the last 10.",
    input: {
      name: "Weekly backup",
      templateId: "full-backup",
      periodId: "all-time",
      destination: "dropbox",
      target: "/Apps/Ledgerly/Backups",
      format: "json",
      frequency: "weekly",
      hour: 21,
      weekday: 0,
      dayOfMonth: 1,
      retention: 10,
      enabled: true,
    },
  },
  {
    title: "Monthly summary by email",
    description: "Last month's summary, sent on the 1st at 8 AM.",
    input: {
      name: "Monthly summary email",
      templateId: "monthly-summary",
      periodId: "last-month",
      destination: "email",
      target: "",
      format: "csv",
      frequency: "monthly",
      hour: 8,
      weekday: 1,
      dayOfMonth: 1,
      retention: 0,
      enabled: true,
    },
  },
  {
    title: "Nightly Google Sheets sync",
    description: "Category analysis for the last 6 months, refreshed at 2 AM.",
    input: {
      name: "Sheets sync",
      templateId: "category-analysis",
      periodId: "last-6-months",
      destination: "google-sheets",
      target: "Ledgerly expenses",
      format: "csv",
      frequency: "daily",
      hour: 2,
      weekday: 1,
      dayOfMonth: 1,
      retention: 0,
      enabled: true,
    },
  },
];

const BLANK: ScheduleInput = {
  name: "",
  templateId: "full-backup",
  periodId: "all-time",
  destination: "dropbox",
  target: "/Apps/Ledgerly",
  format: "json",
  frequency: "weekly",
  hour: 9,
  weekday: 1,
  dayOfMonth: 1,
  retention: 10,
  enabled: true,
};

export function ScheduleDialog({ initial, onClose }: { initial?: ScheduleInput; onClose: () => void }) {
  const { state, saveSchedule } = useCloud();
  const [s, setS] = useState<ScheduleInput>(initial ?? BLANK);
  const set = (patch: Partial<ScheduleInput>) => setS((prev) => ({ ...prev, ...patch }));
  const template = TEMPLATES[s.templateId];
  const dest = DESTINATIONS[s.destination];
  const isStorage = s.destination === "dropbox" || s.destination === "onedrive" || s.destination === "google-drive";
  const disconnected = dest.provider && !state.connections[dest.provider];

  const errors = {
    name: !s.name.trim() ? "Give the automation a name." : undefined,
    target:
      s.destination === "email"
        ? isValidEmailList(s.target)
          ? undefined
          : "Enter one or more email addresses."
        : !s.target.trim()
          ? `Enter a ${dest.targetLabel?.toLowerCase() ?? "target"}.`
          : undefined,
  };
  const valid = !errors.name && !errors.target;
  const [touched, setTouched] = useState(false);

  const save = () => {
    setTouched(true);
    if (!valid) return;
    saveSchedule({ ...s, name: s.name.trim(), target: s.target.trim() });
    onClose();
  };

  const next = nextRun(s, new Date());

  return (
    <Modal open title={initial?.id ? "Edit automation" : "New automation"} onClose={onClose} size="lg">
      <div className="space-y-4">
        <div>
          <label htmlFor="sched-name" className="label">
            Name
          </label>
          <input id="sched-name" className="input" value={s.name} onChange={(e) => set({ name: e.target.value })} placeholder="Weekly backup" />
          {touched && errors.name && <p className="error-text">{errors.name}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sched-template" className="label">
              Template
            </label>
            <select
              id="sched-template"
              className="input"
              value={s.templateId}
              onChange={(e) => {
                const t = TEMPLATES[e.target.value as ScheduleInput["templateId"]];
                set({ templateId: t.id, periodId: t.periods[0].id, format: t.id === "full-backup" ? "json" : s.format });
              }}
            >
              {TEMPLATE_ORDER.map((id) => (
                <option key={id} value={id}>
                  {TEMPLATES[id].name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-period" className="label">
              Period
            </label>
            <select id="sched-period" className="input" value={s.periodId} onChange={(e) => set({ periodId: e.target.value })} disabled={template.periods.length < 2}>
              {template.periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} (at each run)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-dest" className="label">
              Send to
            </label>
            <select
              id="sched-dest"
              className="input"
              value={s.destination}
              onChange={(e) => {
                const d = DESTINATIONS[e.target.value as ScheduleDestination];
                set({ destination: e.target.value as ScheduleDestination, target: d.defaultTarget ?? "" });
              }}
            >
              {SCHEDULE_DESTINATIONS.map((id) => (
                <option key={id} value={id}>
                  {DESTINATIONS[id].name}
                  {DESTINATIONS[id].provider && !state.connections[DESTINATIONS[id].provider!] ? " (not connected)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-target" className="label">
              {dest.targetLabel}
            </label>
            <input
              id="sched-target"
              className="input"
              value={s.target}
              onChange={(e) => set({ target: e.target.value })}
              placeholder={s.destination === "email" ? "you@example.com" : dest.defaultTarget}
            />
            {touched && errors.target && <p className="error-text">{errors.target}</p>}
          </div>
        </div>

        <div>
          <span className="label">Repeats</span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium" role="group" aria-label="Frequency">
              {(["daily", "weekly", "monthly"] as Frequency[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={s.frequency === f}
                  onClick={() => set({ frequency: f })}
                  className={`rounded-md px-3 py-1.5 capitalize transition ${s.frequency === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  {f}
                </button>
              ))}
            </div>
            {s.frequency === "weekly" && (
              <select aria-label="Day of week" className="input w-auto" value={s.weekday} onChange={(e) => set({ weekday: Number(e.target.value) })}>
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            )}
            {s.frequency === "monthly" && (
              <select aria-label="Day of month" className="input w-auto" value={s.dayOfMonth} onChange={(e) => set({ dayOfMonth: Number(e.target.value) })}>
                {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Day {d}
                  </option>
                ))}
              </select>
            )}
            <select aria-label="Time" className="input w-auto" value={s.hour} onChange={(e) => set({ hour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => h).map((h) => (
                <option key={h} value={h}>
                  {new Date(2000, 0, 1, h).toLocaleTimeString("en-US", { hour: "numeric" })}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {dest.provider !== "slack" && s.destination !== "email" && (
            <div>
              <span className="label">Format</span>
              <div className="flex gap-2" role="group" aria-label="Format">
                {(["csv", "json"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={s.format === f}
                    onClick={() => set({ format: f })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ring-1 transition ${
                      s.format === f ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          )}
          {isStorage && (
            <div>
              <label htmlFor="sched-retention" className="label">
                Keep
              </label>
              <select id="sched-retention" className="input" value={s.retention} onChange={(e) => set({ retention: Number(e.target.value) })}>
                <option value={5}>Last 5 versions</option>
                <option value={10}>Last 10 versions</option>
                <option value={30}>Last 30 versions</option>
                <option value={0}>All versions</option>
              </select>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700 ring-1 ring-inset ring-slate-200">
          <p>
            <span className="font-semibold">{describeSchedule(s)}</span>, send <span className="font-medium">{template.name}</span>
            {template.periods.length > 1 && ` (${template.periods.find((p) => p.id === s.periodId)?.label.toLowerCase()})`} to{" "}
            <span className="font-medium">
              {dest.name}
              {s.target ? ` · ${s.target}` : ""}
            </span>
            .
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Next run {next.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.
            Automations run while Ledgerly is open in a browser tab; a run that was missed happens the next time you open it.
          </p>
          {disconnected && <p className="mt-2 text-xs font-medium text-amber-700">{dest.name} isn&apos;t connected. Runs will fail until you connect it.</p>}
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn-primary" onClick={save}>
          {initial?.id ? "Save changes" : "Create automation"}
        </button>
      </div>
    </Modal>
  );
}
