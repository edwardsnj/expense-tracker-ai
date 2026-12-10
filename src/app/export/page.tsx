"use client";

import { Suspense, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useExpenses } from "@/hooks/useExpenses";
import { useCloud, useNow, type ScheduleInput } from "@/hooks/useCloud";
import { useToast } from "@/hooks/useToast";
import { useExpenseModal } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { ListSkeleton } from "@/components/Skeleton";
import { ClockIcon, CloudIcon, ShareIcon } from "@/components/Icons";
import { ConnectPanel } from "@/components/cloud/ConnectPanel";
import { ReportView } from "@/components/cloud/ReportView";
import { RECIPES, ScheduleDialog } from "@/components/cloud/ScheduleDialog";
import { mailtoHref, useCopy } from "@/components/cloud/ShareResult";
import { DemoBadge, DestinationTile, QrCode } from "@/components/cloud/bits";
import { DESTINATIONS, PROVIDER_ORDER } from "@/lib/cloud/providers";
import { describeSchedule, formatRelative, formatTimestamp } from "@/lib/cloud/schedule";
import { formatBytes, reportToTsv } from "@/lib/cloud/serialize";
import { TEMPLATES, TEMPLATE_ORDER, buildReport } from "@/lib/cloud/templates";
import type { ExportJob, ProviderId, SharedLink, TemplateId } from "@/lib/cloud/types";

const TABS = [
  { id: "templates", label: "Templates" },
  { id: "apps", label: "Connected apps" },
  { id: "automations", label: "Automations" },
  { id: "links", label: "Shared links" },
  { id: "activity", label: "Activity" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function ExportPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ExportHub />
    </Suspense>
  );
}

function ExportHub() {
  const { isLoading } = useExpenses();
  const { hydrated, activeJobs } = useCloud();
  const { openShare } = useExpenseModal();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab: TabId = TABS.some((t) => t.id === params.get("tab")) ? (params.get("tab") as TabId) : "templates";
  const setTab = (id: TabId) => router.replace(`${pathname}?tab=${id}`, { scroll: false });

  if (isLoading || !hydrated) return <ListSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Share &amp; export</h1>
          <p className="mt-1 text-sm text-slate-500">Send reports to people and apps, automate backups, and see every export.</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => openShare()}>
          <ShareIcon width={18} height={18} /> New export
        </button>
      </div>

      <div className="flex items-start gap-3 rounded-xl bg-amber-50/70 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
        <DemoBadge className="mt-0.5 shrink-0" />
        <p>
          Connected apps, email sending and uploads are <span className="font-semibold">simulated</span>: no data leaves this browser.
          Downloads, share links, QR codes, &ldquo;Copy for Sheets&rdquo; and &ldquo;Open in mail app&rdquo; really work.
        </p>
      </div>

      <StatusCards onTab={setTab} />

      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-5 overflow-x-auto" role="tablist" aria-label="Export sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-sm font-medium transition ${
                tab === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
              {t.id === "activity" && activeJobs.length > 0 && (
                <span className="rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">{activeJobs.length}</span>
              )}
            </button>
          ))}
        </nav>
      </div>

      <div role="tabpanel">
        {tab === "templates" && <TemplatesTab />}
        {tab === "apps" && <AppsTab />}
        {tab === "automations" && <AutomationsTab />}
        {tab === "links" && <LinksTab />}
        {tab === "activity" && <ActivityTab />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function StatusCards({ onTab }: { onTab: (t: TabId) => void }) {
  const { state, sync, runExport } = useCloud();
  const toast = useToast();
  const now = useNow();
  const connected = PROVIDER_ORDER.filter((p) => state.connections[p]);
  const active = state.schedules.filter((s) => s.enabled);
  const nextRunAt = active.map((s) => s.nextRunAt).sort()[0];
  const storage = (["dropbox", "onedrive", "google-drive"] as ProviderId[]).find((p) => state.connections[p]);

  const backupNow = async () => {
    const { job } = await runExport({ templateId: "full-backup", periodId: "all-time", destination: storage ?? "download", format: "json" });
    toast(storage ? `Backing up to ${DESTINATIONS[storage].name} (demo)` : `Backup downloaded as ${job.filename}`);
  };

  const syncText = {
    syncing: "Export in progress",
    "backed-up": "All changes backed up",
    pending: "Changes since last backup",
    never: "No backup yet",
  }[sync.state];
  const syncDot = { syncing: "bg-brand-500 animate-pulse", "backed-up": "bg-emerald-500", pending: "bg-amber-500", never: "bg-slate-300" }[sync.state];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card icon={<CloudIcon width={18} height={18} />} title="Backup">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className={`h-2.5 w-2.5 rounded-full ${syncDot}`} /> {syncText}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {sync.lastBackupAt ? `Last full backup ${formatRelative(sync.lastBackupAt, now)}` : "Back up to keep a copy outside this browser."}
        </p>
        <button type="button" className="btn-secondary mt-3 px-3 py-1.5 text-xs" onClick={backupNow} disabled={sync.state === "syncing"}>
          Back up now{storage ? ` to ${DESTINATIONS[storage].name}` : " (download)"}
        </button>
      </Card>
      <Card icon={<ShareIcon width={18} height={18} />} title="Connected apps">
        <p className="text-sm font-semibold text-slate-900">
          {connected.length} of {PROVIDER_ORDER.length} connected
        </p>
        <div className="mt-2 flex -space-x-1.5">
          {PROVIDER_ORDER.map((p) => (
            <span key={p} className={`rounded-xl ring-2 ring-white ${state.connections[p] ? "" : "opacity-25 grayscale"}`}>
              <DestinationTile id={p} size={28} />
            </span>
          ))}
        </div>
        <button type="button" className="mt-3 text-xs font-semibold text-brand-600 hover:text-brand-700" onClick={() => onTab("apps")}>
          Manage connections →
        </button>
      </Card>
      <Card icon={<ClockIcon width={18} height={18} />} title="Automations">
        <p className="text-sm font-semibold text-slate-900">
          {active.length} active {active.length === 1 ? "automation" : "automations"}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">{nextRunAt ? `Next run ${formatRelative(nextRunAt, now)}` : "Nothing scheduled"}</p>
        <button type="button" className="mt-3 text-xs font-semibold text-brand-600 hover:text-brand-700" onClick={() => onTab("automations")}>
          {active.length ? "View automations →" : "Set one up →"}
        </button>
      </Card>
    </div>
  );
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        <span className="text-slate-400">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------

function TemplatesTab() {
  const { expenses } = useExpenses();
  const { openShare } = useExpenseModal();
  const [preview, setPreview] = useState<TemplateId | null>(null);
  const reports = useMemo(
    () => Object.fromEntries(TEMPLATE_ORDER.map((id) => [id, buildReport(expenses, id, TEMPLATES[id].periods[0].id)])),
    [expenses],
  );

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {TEMPLATE_ORDER.map((id) => {
          const t = TEMPLATES[id];
          const r = reports[id];
          return (
            <article key={id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-xl" aria-hidden>
                  {t.icon}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{t.periods.map((p) => p.label).join(" · ")}</span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900">{t.name}</h3>
              <p className="mt-1 flex-1 text-sm text-slate-500">{t.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                {r.metrics.slice(0, 2).map((m) => (
                  <div key={m.label}>
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{m.label}</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{m.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex gap-2">
                <button type="button" className="btn-secondary flex-1" onClick={() => setPreview(id)}>
                  Preview
                </button>
                <button type="button" className="btn-primary flex-1" onClick={() => openShare({ templateId: id })}>
                  Use template
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {preview && (
        <Modal open title={reports[preview].title} onClose={() => setPreview(null)} size="xl">
          <ReportView report={reports[preview]} maxRows={25} />
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setPreview(null)}>
              Close
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setPreview(null);
                openShare({ templateId: preview });
              }}
            >
              Share or export
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------

function AppsTab() {
  const { state, disconnect } = useCloud();
  const toast = useToast();
  const now = useNow();
  const [connecting, setConnecting] = useState<ProviderId | null>(null);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PROVIDER_ORDER.map((p) => {
          const d = DESTINATIONS[p];
          const c = state.connections[p];
          return (
            <article key={p} className="card flex flex-col p-5">
              <div className="flex items-center gap-3">
                <DestinationTile id={p} size={40} />
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900">{d.name}</h3>
                  <p className="text-xs text-slate-500">{d.blurb}</p>
                </div>
              </div>
              <div className="mt-4 flex-1 text-sm">
                {c ? (
                  <>
                    <p className="flex items-center gap-1.5 font-medium text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" /> Connected
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{c.account}</p>
                    <p className="text-xs text-slate-500">{c.lastSyncAt ? `Last sync ${formatRelative(c.lastSyncAt, now)}` : "Not synced yet"}</p>
                  </>
                ) : (
                  <p className="flex items-center gap-1.5 text-slate-500">
                    <span className="h-2 w-2 rounded-full bg-slate-300" /> Not connected
                  </p>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <DemoBadge />
                {c ? (
                  <button
                    type="button"
                    className="btn-secondary px-3 py-1.5 text-xs"
                    onClick={() => {
                      disconnect(p);
                      toast(`${d.name} disconnected. Its automations are paused.`, { variant: "info" });
                    }}
                  >
                    Disconnect
                  </button>
                ) : (
                  <button type="button" className="btn-primary px-3 py-1.5 text-xs" onClick={() => setConnecting(p)}>
                    Connect
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {connecting && (
        <Modal open title="Connect an app" onClose={() => setConnecting(null)}>
          <ConnectPanel provider={connecting} onDone={() => setConnecting(null)} onCancel={() => setConnecting(null)} />
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------

function AutomationsTab() {
  const { state, setScheduleEnabled, deleteSchedule, runScheduleNow } = useCloud();
  const toast = useToast();
  const now = useNow();
  const [editing, setEditing] = useState<{ input?: ScheduleInput; key: number } | null>(null);

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Quick start</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {RECIPES.map((r) => (
            <button
              key={r.title}
              type="button"
              onClick={() => setEditing({ input: r.input, key: Date.now() })}
              className="card flex items-start gap-3 p-4 text-left transition hover:border-brand-300 hover:shadow-md"
            >
              <DestinationTile id={r.input.destination} size={32} />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{r.title}</span>
                <span className="block text-xs text-slate-500">{r.description}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Your automations</h2>
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setEditing({ key: Date.now() })}>
            New automation
          </button>
        </div>
        {state.schedules.length === 0 ? (
          <Empty title="No automations yet" body="Pick a quick start above, or create one to back up or share reports on a schedule." />
        ) : (
          <ul className="card divide-y divide-slate-100">
            {state.schedules.map((s) => {
              const d = DESTINATIONS[s.destination];
              return (
                <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <DestinationTile id={s.destination} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium text-slate-900">
                      {s.name} {!s.enabled && <span className="rounded bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-500">Paused</span>}
                    </p>
                    <p className="truncate text-sm text-slate-500">
                      {TEMPLATES[s.templateId].name} → {d.name} · {s.target}
                    </p>
                    <p className="text-xs text-slate-500">
                      {describeSchedule(s)}
                      {s.enabled && ` · next ${formatRelative(s.nextRunAt, now)}`}
                      {s.lastRunAt && ` · last ran ${formatRelative(s.lastRunAt, now)}`}
                      {s.retention > 0 && ` · keeps ${s.retention}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Toggle
                      checked={s.enabled}
                      label={`${s.enabled ? "Pause" : "Resume"} ${s.name}`}
                      onChange={(v) => setScheduleEnabled(s.id, v)}
                    />
                    <button
                      type="button"
                      className="btn-secondary px-3 py-1.5 text-xs"
                      onClick={() => {
                        runScheduleNow(s.id);
                        toast(`Running ${s.name}`, { variant: "info" });
                      }}
                    >
                      Run now
                    </button>
                    <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setEditing({ input: s, key: Date.now() })}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rounded-lg px-2 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      onClick={() => {
                        deleteSchedule(s.id);
                        toast(`Deleted ${s.name}`, { variant: "info" });
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {editing && <ScheduleDialog key={editing.key} initial={editing.input} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition ${checked ? "bg-brand-600" : "bg-slate-300"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[1.125rem]" : "left-0.5"}`} />
    </button>
  );
}

// ---------------------------------------------------------------------------

function LinksTab() {
  const { state, removeLink } = useCloud();
  const now = useNow();
  const [qr, setQr] = useState<SharedLink | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = async (l: SharedLink) => {
    await navigator.clipboard.writeText(l.url);
    setCopiedId(l.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">
        Each link holds a snapshot of the report inside the URL. Removing a link here only hides it from this list: anyone who already has
        it can still open it until it expires.
      </p>
      {state.links.length === 0 ? (
        <Empty title="No shared links yet" body="Create one from New export → Share link." />
      ) : (
        <ul className="card divide-y divide-slate-100">
          {state.links.map((l) => {
            const expired = l.expiresAt !== null && new Date(l.expiresAt) <= now;
            return (
              <li key={l.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <DestinationTile id="link" size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{l.title}</p>
                  <p className="text-xs text-slate-500">
                    Created {formatRelative(l.createdAt, now)} · {l.includesItems ? "with items" : "summary only"} ·{" "}
                    {expired ? (
                      <span className="font-medium text-rose-600">Expired</span>
                    ) : l.expiresAt ? (
                      `expires ${formatRelative(l.expiresAt, now)}`
                    ) : (
                      "never expires"
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => copy(l)} disabled={expired}>
                    {copiedId === l.id ? "Copied" : "Copy link"}
                  </button>
                  <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setQr(l)} disabled={expired}>
                    QR code
                  </button>
                  <a className="btn-secondary px-3 py-1.5 text-xs" href={l.url} target="_blank" rel="noopener noreferrer">
                    Open
                  </a>
                  <button type="button" className="rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100" onClick={() => removeLink(l.id)}>
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {qr && (
        <Modal open title="Scan to open" onClose={() => setQr(null)}>
          <div className="flex flex-col items-center gap-3">
            <QrCode value={qr.url} size={300} label={`QR code for ${qr.title}`} />
            <p className="text-center text-sm text-slate-600">{qr.title}</p>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function ActivityTab() {
  const { state, clearHistory } = useCloud();
  const now = useNow(15_000);

  if (state.history.length === 0) return <Empty title="No exports yet" body="Every export, upload, email and scheduled run will show up here." />;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button type="button" className="text-xs font-semibold text-slate-500 hover:text-slate-700" onClick={clearHistory}>
          Clear history
        </button>
      </div>
      <ol className="card divide-y divide-slate-100">
        {state.history.map((j) => (
          <JobRow key={j.id} job={j} now={now} />
        ))}
      </ol>
    </div>
  );
}

function JobRow({ job, now }: { job: ExportJob; now: Date }) {
  const { state } = useCloud();
  const { expenses } = useExpenses();
  const toast = useToast();
  const [copied, copy] = useCopy();
  const d = DESTINATIONS[job.destination];
  const link = job.linkId ? state.links.find((l) => l.id === job.linkId) : undefined;

  const copyForSheets = async () => {
    // Rebuilt from current data, ready to paste into a sheet.
    const report = buildReport(expenses, job.templateId, job.periodId);
    await navigator.clipboard.writeText(reportToTsv(report));
    toast("Copied. Paste into cell A1 of a Google Sheet.");
  };

  return (
    <li className="flex gap-3 p-4">
      <DestinationTile id={job.destination} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate font-medium text-slate-900">{job.title}</p>
          <StatusPill job={job} />
          {job.simulated && <DemoBadge />}
        </div>
        <p className="mt-0.5 truncate text-sm text-slate-500">
          {d.name}
          {job.target ? ` · ${job.target}` : ""} · {job.trigger === "schedule" ? `Automation: ${job.scheduleName}` : "Manual"}
        </p>
        {job.status === "running" ? (
          <div className="mt-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-500 transition-all duration-700" style={{ width: `${Math.max(6, job.progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">{job.stage}…</p>
          </div>
        ) : (
          <p className="mt-0.5 text-xs text-slate-500">
            <time dateTime={job.createdAt} title={formatTimestamp(job.createdAt)}>
              {formatRelative(job.createdAt, now)}
            </time>
            {" · "}
            {job.records} {job.records === 1 ? "record" : "records"} · {formatBytes(job.bytes)}
            {job.destination !== "link" && ` · ${job.filename}`}
            {job.error && <span className="text-rose-600"> · {job.error}</span>}
          </p>
        )}
        {job.status === "done" && (
          <div className="mt-2 flex flex-wrap gap-2">
            {link && (
              <button type="button" className="btn-secondary px-2.5 py-1 text-xs" onClick={() => copy(link.url)}>
                {copied ? "Copied" : "Copy link"}
              </button>
            )}
            {job.destination === "google-sheets" && (
              <button type="button" className="btn-secondary px-2.5 py-1 text-xs" onClick={copyForSheets}>
                Copy for Sheets
              </button>
            )}
            {job.destination === "email" && job.target && (
              <a
                className="btn-secondary px-2.5 py-1 text-xs"
                href={mailtoHref(job.target, job.title, link ? `View the report: ${link.url}\n` : `${job.filename} (export from Ledgerly)\n`)}
              >
                Open in mail app
              </a>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function StatusPill({ job }: { job: ExportJob }) {
  const styles = {
    running: "bg-brand-50 text-brand-700 ring-brand-200",
    done: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    failed: "bg-rose-50 text-rose-700 ring-rose-200",
  }[job.status];
  const label = { running: "In progress", done: job.destination === "email" ? "Sent" : "Completed", failed: "Failed" }[job.status];
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${styles}`}>{label}</span>;
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
      <p className="text-sm font-medium text-slate-700">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{body}</p>
    </div>
  );
}
