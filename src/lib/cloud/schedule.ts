import type { Frequency, Schedule } from "./types";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The first run strictly after `after`, in local time. */
export function nextRun(s: Pick<Schedule, "frequency" | "hour" | "weekday" | "dayOfMonth">, after: Date): Date {
  const d = new Date(after.getFullYear(), after.getMonth(), after.getDate(), s.hour, 0, 0, 0);
  if (s.frequency === "daily") {
    if (d <= after) d.setDate(d.getDate() + 1);
  } else if (s.frequency === "weekly") {
    d.setDate(d.getDate() + ((s.weekday - d.getDay() + 7) % 7));
    if (d <= after) d.setDate(d.getDate() + 7);
  } else {
    d.setDate(s.dayOfMonth);
    if (d <= after) d.setMonth(d.getMonth() + 1, s.dayOfMonth);
  }
  return d;
}

function hourLabel(hour: number): string {
  return new Date(2000, 0, 1, hour).toLocaleTimeString("en-US", { hour: "numeric" });
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function describeSchedule(s: Pick<Schedule, "frequency" | "hour" | "weekday" | "dayOfMonth">): string {
  const at = hourLabel(s.hour);
  const forms: Record<Frequency, string> = {
    daily: `Every day at ${at}`,
    weekly: `Every ${WEEKDAYS[s.weekday]} at ${at}`,
    monthly: `On the ${ordinal(s.dayOfMonth)} of every month at ${at}`,
  };
  return forms[s.frequency];
}

export function formatRelative(iso: string, now: Date): string {
  const diff = new Date(iso).getTime() - now.getTime();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (abs < 45_000) return diff < 0 ? "just now" : "in a moment";
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["minute", 60_000],
    ["hour", 3_600_000],
    ["day", 86_400_000],
    ["week", 604_800_000],
    ["month", 2_592_000_000],
  ];
  let chosen = units[0];
  for (const u of units) if (abs >= u[1]) chosen = u;
  return rtf.format(Math.round(diff / chosen[1]), chosen[0]);
}

export function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
