"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { sum } from "@/lib/analytics";
import { createId } from "@/lib/storage";
import { DESTINATIONS, jobStages } from "@/lib/cloud/providers";
import { nextRun } from "@/lib/cloud/schedule";
import { byteSize, downloadText, serialize, slugFilename } from "@/lib/cloud/serialize";
import { encodeSharePayload, shareUrl, summaryOnly } from "@/lib/cloud/share";
import { EMPTY_CLOUD_STATE, HISTORY_LIMIT, loadCloudState, saveCloudState } from "@/lib/cloud/storage";
import { TEMPLATES, buildReport } from "@/lib/cloud/templates";
import type { CloudState, DestinationId, ExportJob, FileFormat, ProviderId, Schedule, SharedLink, TemplateId } from "@/lib/cloud/types";
import type { Expense } from "@/lib/types";
import { useExpenses } from "./useExpenses";

export interface ExportRequest {
  templateId: TemplateId;
  periodId: string;
  destination: DestinationId;
  format: FileFormat;
  target?: string;
  /** Share links: include itemized tables (longer link). */
  includeItems?: boolean;
  /** Share links: days until the link stops opening; null = never. */
  expiresInDays?: number | null;
  trigger?: "manual" | "schedule";
  scheduleName?: string;
}

export type SyncState = "syncing" | "backed-up" | "pending" | "never";

export type ScheduleInput = Omit<Schedule, "id" | "createdAt" | "nextRunAt" | "lastRunAt"> & { id?: string };

interface CloudContextValue {
  state: CloudState;
  hydrated: boolean;
  activeJobs: ExportJob[];
  sync: { state: SyncState; lastBackupAt?: string };
  runExport: (req: ExportRequest) => Promise<{ job: ExportJob; link?: SharedLink }>;
  connect: (provider: ProviderId, account: string) => void;
  disconnect: (provider: ProviderId) => void;
  saveSchedule: (input: ScheduleInput) => void;
  deleteSchedule: (id: string) => void;
  setScheduleEnabled: (id: string, enabled: boolean) => void;
  runScheduleNow: (id: string) => void;
  removeLink: (id: string) => void;
  clearHistory: () => void;
}

const CloudContext = createContext<CloudContextValue | null>(null);

/** Changes whenever expenses are added, edited or removed. */
export function dataFingerprint(expenses: Expense[]): string {
  const latest = expenses.reduce((m, e) => (e.updatedAt > m ? e.updatedAt : m), "");
  return `${expenses.length}|${sum(expenses)}|${latest}`;
}

const STAGE_MS = 900;

export function CloudProvider({ children }: { children: ReactNode }) {
  const { expenses, isLoading } = useExpenses();
  const [state, setState] = useState<CloudState>(EMPTY_CLOUD_STATE);
  const [hydrated, setHydrated] = useState(false);
  const timers = useRef<number[]>([]);
  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const loaded = loadCloudState();
    // Jobs can't survive a reload; anything still "running" was cut off.
    const history = loaded.history.map((j) =>
      j.status === "running" ? { ...j, status: "failed" as const, error: "Interrupted: the app was closed before it finished." } : j,
    );
    setState({ ...loaded, history });
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      saveCloudState(state);
    } catch (err) {
      console.error(err);
    }
  }, [state, hydrated]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const patchJob = useCallback((id: string, patch: Partial<ExportJob>) => {
    setState((s) => ({ ...s, history: s.history.map((j) => (j.id === id ? { ...j, ...patch } : j)) }));
  }, []);

  const runExport = useCallback<CloudContextValue["runExport"]>(
    async (req) => {
      const now = new Date();
      const data = expensesRef.current;
      const template = TEMPLATES[req.templateId];
      const dest = DESTINATIONS[req.destination];
      const report = buildReport(data, req.templateId, req.periodId, now);
      const { content, mimeType } = serialize(report, req.format, data);
      const filename = slugFilename(report, req.format);
      const isBackup = req.templateId === "full-backup";

      let link: SharedLink | undefined;
      // Links are real; emails "contain" one too, so recipients get something that works.
      if ((req.destination === "link" || req.destination === "email") && template.shareable) {
        const shared = req.includeItems ? report : summaryOnly(report);
        const expiresAt = req.expiresInDays ? new Date(now.getTime() + req.expiresInDays * 86_400_000).toISOString() : null;
        const fragment = await encodeSharePayload({ report: shared, createdAt: now.toISOString(), expiresAt });
        link = {
          id: createId(),
          title: report.title,
          templateId: req.templateId,
          url: shareUrl(fragment),
          createdAt: now.toISOString(),
          expiresAt,
          includesItems: !!req.includeItems,
        };
      }

      const job: ExportJob = {
        id: createId(),
        templateId: req.templateId,
        periodId: req.periodId,
        title: report.title,
        destination: req.destination,
        target: req.target,
        format: req.format,
        trigger: req.trigger ?? "manual",
        scheduleName: req.scheduleName,
        status: "running",
        stage: "Preparing report",
        progress: 0,
        createdAt: now.toISOString(),
        records: report.recordCount,
        bytes: req.destination === "link" && link ? byteSize(link.url) : byteSize(content),
        filename: req.destination === "link" ? "Share link" : filename,
        simulated: dest.simulated,
        linkId: link?.id,
      };

      const provider = dest.provider;
      if (provider && !stateRef.current.connections[provider]) {
        job.status = "failed";
        job.error = `${dest.name} isn't connected.`;
        job.finishedAt = now.toISOString();
      } else if (!dest.simulated) {
        if (req.destination === "download") downloadText(content, mimeType, filename);
        job.status = "done";
        job.stage = "Done";
        job.progress = 1;
        job.finishedAt = now.toISOString();
      }

      setState((s) => ({
        ...s,
        history: [job, ...s.history].slice(0, HISTORY_LIMIT),
        links: link ? [link, ...s.links] : s.links,
        lastBackup:
          job.status === "done" && isBackup ? { at: now.toISOString(), fingerprint: dataFingerprint(data) } : s.lastBackup,
      }));

      if (job.status === "running") {
        const stages = jobStages(req.destination, req.format);
        stages.forEach((stage, i) => {
          timers.current.push(
            window.setTimeout(() => patchJob(job.id, { stage, progress: (i + 0.5) / stages.length }), i * STAGE_MS + 50),
          );
        });
        timers.current.push(
          window.setTimeout(() => {
            const finishedAt = new Date().toISOString();
            setState((s) => ({
              ...s,
              history: s.history.map((j) => (j.id === job.id ? { ...j, status: "done", stage: "Done", progress: 1, finishedAt } : j)),
              connections:
                provider && s.connections[provider]
                  ? { ...s.connections, [provider]: { ...s.connections[provider]!, lastSyncAt: finishedAt } }
                  : s.connections,
              lastBackup: isBackup ? { at: finishedAt, fingerprint: dataFingerprint(data) } : s.lastBackup,
            }));
          }, stages.length * STAGE_MS + 300),
        );
      }

      return { job, link };
    },
    [patchJob],
  );

  // --- Scheduler: runs due schedules while the app is open, and catches up once on launch.
  // `started` stops a run from firing twice before state catches up (e.g. effects run twice in dev).
  const started = useRef(new Set<string>());
  const runSchedule = useCallback(
    (s: Schedule, now: Date) => {
      const runKey = `${s.id}@${s.nextRunAt}@${s.lastRunAt ?? ""}`;
      if (started.current.has(runKey)) return;
      started.current.add(runKey);
      void runExport({
        templateId: s.templateId,
        periodId: s.periodId,
        destination: s.destination,
        format: s.format,
        target: s.target,
        trigger: "schedule",
        scheduleName: s.name,
      });
      setState((st) => ({
        ...st,
        schedules: st.schedules.map((x) =>
          x.id === s.id ? { ...x, lastRunAt: now.toISOString(), nextRunAt: nextRun(x, now).toISOString() } : x,
        ),
      }));
    },
    [runExport],
  );

  useEffect(() => {
    if (!hydrated || isLoading) return;
    const tick = () => {
      const now = new Date();
      for (const s of stateRef.current.schedules) {
        if (s.enabled && new Date(s.nextRunAt) <= now) runSchedule(s, now);
      }
    };
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [hydrated, isLoading, runSchedule]);

  const connect = useCallback((provider: ProviderId, account: string) => {
    setState((s) => ({ ...s, connections: { ...s.connections, [provider]: { account, connectedAt: new Date().toISOString() } } }));
  }, []);

  const disconnect = useCallback((provider: ProviderId) => {
    setState((s) => {
      const connections = { ...s.connections };
      delete connections[provider];
      // Schedules that target it pause rather than fail every run.
      const schedules = s.schedules.map((x) => (x.destination === provider ? { ...x, enabled: false } : x));
      return { ...s, connections, schedules };
    });
  }, []);

  const saveSchedule = useCallback((input: ScheduleInput) => {
    const now = new Date();
    setState((s) => {
      const existing = input.id ? s.schedules.find((x) => x.id === input.id) : undefined;
      const schedule: Schedule = {
        ...input,
        id: existing?.id ?? createId(),
        createdAt: existing?.createdAt ?? now.toISOString(),
        lastRunAt: existing?.lastRunAt,
        nextRunAt: nextRun(input, now).toISOString(),
      };
      return {
        ...s,
        schedules: existing ? s.schedules.map((x) => (x.id === schedule.id ? schedule : x)) : [...s.schedules, schedule],
      };
    });
  }, []);

  const deleteSchedule = useCallback((id: string) => {
    setState((s) => ({ ...s, schedules: s.schedules.filter((x) => x.id !== id) }));
  }, []);

  const setScheduleEnabled = useCallback((id: string, enabled: boolean) => {
    const now = new Date();
    setState((s) => ({
      ...s,
      // Re-enabling starts from now, so a paused schedule doesn't fire immediately for a missed run.
      schedules: s.schedules.map((x) => (x.id === id ? { ...x, enabled, nextRunAt: enabled ? nextRun(x, now).toISOString() : x.nextRunAt } : x)),
    }));
  }, []);

  const runScheduleNow = useCallback(
    (id: string) => {
      const s = stateRef.current.schedules.find((x) => x.id === id);
      if (s) runSchedule(s, new Date());
    },
    [runSchedule],
  );

  const removeLink = useCallback((id: string) => {
    setState((s) => ({ ...s, links: s.links.filter((l) => l.id !== id) }));
  }, []);

  const clearHistory = useCallback(() => {
    setState((s) => ({ ...s, history: s.history.filter((j) => j.status === "running") }));
  }, []);

  const fingerprint = useMemo(() => dataFingerprint(expenses), [expenses]);
  const activeJobs = useMemo(() => state.history.filter((j) => j.status === "running"), [state.history]);
  const sync = useMemo<CloudContextValue["sync"]>(() => {
    const lastBackupAt = state.lastBackup?.at;
    if (activeJobs.length > 0) return { state: "syncing", lastBackupAt };
    if (!state.lastBackup) return { state: "never" };
    return { state: state.lastBackup.fingerprint === fingerprint ? "backed-up" : "pending", lastBackupAt };
  }, [activeJobs.length, state.lastBackup, fingerprint]);

  const value: CloudContextValue = {
    state,
    hydrated,
    activeJobs,
    sync,
    runExport,
    connect,
    disconnect,
    saveSchedule,
    deleteSchedule,
    setScheduleEnabled,
    runScheduleNow,
    removeLink,
    clearHistory,
  };

  return <CloudContext.Provider value={value}>{children}</CloudContext.Provider>;
}

export function useCloud(): CloudContextValue {
  const ctx = useContext(CloudContext);
  if (!ctx) throw new Error("useCloud must be used within CloudProvider");
  return ctx;
}

/** Re-renders every `intervalMs`, for relative timestamps. */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
