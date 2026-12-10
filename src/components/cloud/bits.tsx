"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useCloud, useNow } from "@/hooks/useCloud";
import { CloudIcon } from "../Icons";
import { DESTINATIONS } from "@/lib/cloud/providers";
import { encodeQr } from "@/lib/cloud/qr";
import { formatRelative } from "@/lib/cloud/schedule";
import type { DestinationId } from "@/lib/cloud/types";

export function DestinationTile({ id, size = 36 }: { id: DestinationId; size?: number }) {
  const d = DESTINATIONS[id];
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-xl font-semibold text-white shadow-sm"
      style={{ backgroundColor: d.tint, width: size, height: size, fontSize: size * 0.36 }}
    >
      {d.monogram}
    </span>
  );
}

export function DemoBadge({ className = "" }: { className?: string }) {
  return (
    <span
      title="Simulated: no data leaves this browser"
      className={`inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200 ${className}`}
    >
      Demo
    </span>
  );
}

/** Crisp SVG QR code; one path, so it scales and prints cleanly. */
export function QrCode({ value, size = 184, label }: { value: string; size?: number; label: string }) {
  const result = useMemo(() => {
    try {
      // Level L: screens don't get scuffed, and the lower level keeps long links scannable.
      return { matrix: encodeQr(value, "L") };
    } catch (err) {
      return { error: (err as Error).message };
    }
  }, [value]);

  if ("error" in result)
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500"
        style={{ width: size, height: size }}
      >
        This link is too long for a QR code. Share the summary-only version to get one.
      </div>
    );

  const { matrix } = result;
  const quiet = 4;
  const dim = matrix.length + quiet * 2;
  let d = "";
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) d += `M${x + quiet},${y + quiet}h1v1h-1z`;
    }),
  );
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${dim} ${dim}`} width={size} height={size} shapeRendering="crispEdges" className="rounded-xl bg-white ring-1 ring-slate-200">
      <rect width={dim} height={dim} fill="#fff" />
      <path d={d} fill="#0f172a" />
    </svg>
  );
}

const SYNC_STYLES = {
  syncing: { dot: "bg-brand-500 animate-pulse", text: "Syncing…" },
  "backed-up": { dot: "bg-emerald-500", text: "Backed up" },
  pending: { dot: "bg-amber-500", text: "Changes not backed up" },
  never: { dot: "bg-slate-300", text: "No backup yet" },
} as const;

/** Compact status pill linking to the export hub. */
export function SyncBadge({ compact = false }: { compact?: boolean }) {
  const { sync, activeJobs, hydrated } = useCloud();
  const now = useNow();
  if (!hydrated) return null;
  const s = SYNC_STYLES[sync.state];
  const detail =
    sync.state === "syncing"
      ? `${activeJobs.length} job${activeJobs.length === 1 ? "" : "s"} running`
      : sync.lastBackupAt
        ? `Last backup ${formatRelative(sync.lastBackupAt, now)}`
        : "Set up automatic backups";
  return (
    <Link
      href="/export"
      title={`${s.text}. ${detail}`}
      className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-slate-100"
    >
      {compact ? (
        <span className="relative text-slate-500">
          <CloudIcon />
          <span className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${s.dot}`} />
          <span className="sr-only">{s.text}</span>
        </span>
      ) : (
        <span className="flex min-w-0 items-center gap-2.5">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} />
          <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-slate-700">{s.text}</span>
          <span className="block truncate text-[11px] text-slate-500">{detail}</span>
          </span>
        </span>
      )}
    </Link>
  );
}
