"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useExpenses } from "@/hooks/useExpenses";
import { useCloud } from "@/hooks/useCloud";
import { useToast } from "@/hooks/useToast";
import { DESTINATIONS, DESTINATION_ORDER, isValidEmailList } from "@/lib/cloud/providers";
import { TEMPLATES, TEMPLATE_ORDER, buildReport } from "@/lib/cloud/templates";
import type { DestinationId, FileFormat, ProviderId, SharedLink, TemplateId } from "@/lib/cloud/types";
import { Modal } from "../Modal";
import { SpinnerIcon } from "../Icons";
import { ConnectPanel } from "./ConnectPanel";
import { DemoBadge, DestinationTile } from "./bits";
import { ReportView } from "./ReportView";
import { ShareResult, mailtoHref } from "./ShareResult";

export interface ComposerPreset {
  templateId?: TemplateId;
  destination?: DestinationId;
}

const EXPIRY_OPTIONS: { label: string; days: number | null }[] = [
  { label: "1 day", days: 1 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "Never", days: null },
];

export function ExportComposer({ preset, onClose }: { preset?: ComposerPreset; onClose: () => void }) {
  const { expenses } = useExpenses();
  const { state, runExport } = useCloud();
  const toast = useToast();
  const router = useRouter();

  const [templateId, setTemplateId] = useState<TemplateId>(preset?.templateId ?? "monthly-summary");
  const [periodId, setPeriodId] = useState(TEMPLATES[templateId].periods[0].id);
  const [destination, setDestination] = useState<DestinationId>(preset?.destination ?? "link");
  const [format, setFormat] = useState<FileFormat>("csv");
  const [targets, setTargets] = useState<Partial<Record<DestinationId, string>>>({});
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [includeItems, setIncludeItems] = useState(false);
  const [expiry, setExpiry] = useState<number | null>(7);
  const [connecting, setConnecting] = useState<ProviderId | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<SharedLink | null>(null);

  const template = TEMPLATES[templateId];
  const dest = DESTINATIONS[destination];
  const report = useMemo(() => buildReport(expenses, templateId, periodId), [expenses, templateId, periodId]);
  const target = targets[destination] ?? dest.defaultTarget ?? "";
  const hasItemized = report.tables.some((t) => t.itemized);
  const connected = !dest.provider || !!state.connections[dest.provider];
  const linkBlocked = destination === "link" && !template.shareable;

  const chooseTemplate = (id: TemplateId) => {
    setTemplateId(id);
    setPeriodId(TEMPLATES[id].periods[0].id);
    if (id === "full-backup") {
      setFormat("json");
      if (destination === "link") setDestination("download");
    }
  };

  const error = linkBlocked
    ? "Full backups can't be shared as links. Choose another destination."
    : destination === "email" && !isValidEmailList(target)
      ? "Enter one or more email addresses."
      : dest.targetLabel && !target.trim()
        ? `Enter a ${dest.targetLabel.toLowerCase()}.`
        : null;
  const canSubmit = !busy && connected && !error;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const { job, link } = await runExport({
        templateId,
        periodId,
        destination,
        format,
        target: dest.targetLabel ? target.trim() : undefined,
        includeItems,
        expiresInDays: expiry,
      });
      if (destination === "link" && link) {
        setCreated(link);
        return;
      }
      if (destination === "download") {
        toast(`Downloaded ${job.filename}`);
      } else if (destination === "email") {
        const body = `${message ? `${message}\n\n` : ""}${link ? `View the report: ${link.url}\n` : `${job.filename} is attached.\n`}`;
        toast(`Email to ${target} queued (demo, not actually sent)`, {
          action: { label: "Open in mail app", onClick: () => (window.location.href = mailtoHref(target, subject || report.title, body)) },
        });
      } else {
        toast(`${dest.actionVerb === "Sync" ? "Syncing" : "Uploading"} to ${dest.name} in the background (demo)`, {
          action: { label: "View activity", onClick: () => router.push("/export?tab=activity") },
        });
      }
      onClose();
    } catch (err) {
      console.error(err);
      toast("Export failed. Please try again.", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <Modal open title="Share link created" onClose={onClose} size="xl">
        <ShareResult link={created} />
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setCreated(null)}>
            Create another
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open title="Share & export" onClose={onClose} size="xl">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {/* 1. Template */}
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Template</h3>
            <div role="radiogroup" aria-label="Template" className="grid grid-cols-2 gap-2">
              {TEMPLATE_ORDER.map((id) => {
                const t = TEMPLATES[id];
                const active = id === templateId;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-autofocus={active || undefined}
                    onClick={() => chooseTemplate(id)}
                    className={`rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20 ${
                      active ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-lg" aria-hidden>
                      {t.icon}
                    </span>
                    <span className="mt-1 block text-sm font-semibold text-slate-900">{t.name}</span>
                    <span className="block text-xs text-slate-500">{t.tagline}</span>
                  </button>
                );
              })}
            </div>
            {template.periods.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Period">
                {template.periods.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={p.id === periodId}
                    onClick={() => setPeriodId(p.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      p.id === periodId ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* 2. Destination */}
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Send to</h3>
            <div role="radiogroup" aria-label="Destination" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DESTINATION_ORDER.map((id) => {
                const d = DESTINATIONS[id];
                const active = id === destination;
                const isConnected = !d.provider || !!state.connections[d.provider];
                const disabled = id === "link" && !template.shareable;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={disabled}
                    title={disabled ? "Full backups can't be shared as links" : d.blurb}
                    onClick={() => {
                      setDestination(id);
                      setConnecting(null);
                    }}
                    className={`relative flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-40 ${
                      active ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <DestinationTile id={id} size={32} />
                    <span className="text-xs font-semibold text-slate-800">{d.name}</span>
                    {d.provider && (
                      <span
                        className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${isConnected ? "bg-emerald-500" : "bg-slate-300"}`}
                        title={isConnected ? "Connected" : "Not connected"}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Details */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">{dest.name}</h3>
              {dest.simulated ? <DemoBadge /> : <span className="text-xs text-emerald-700">Runs in your browser</span>}
            </div>

            {dest.provider && !connected ? (
              connecting === dest.provider ? (
                <ConnectPanel provider={dest.provider} onDone={() => setConnecting(null)} onCancel={() => setConnecting(null)} />
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 px-4 py-3">
                  <p className="text-sm text-slate-600">Connect {dest.name} to send exports there.</p>
                  <button type="button" className="btn-primary shrink-0" onClick={() => setConnecting(dest.provider!)}>
                    Connect
                  </button>
                </div>
              )
            ) : (
              <>
                {dest.provider && (
                  <p className="text-xs text-slate-500">
                    Connected as <span className="font-medium text-slate-700">{state.connections[dest.provider]!.account}</span>
                  </p>
                )}

                {(destination === "download" || (dest.provider && destination !== "slack")) && (
                  <div className="flex gap-2" role="group" aria-label="File format">
                    {(["csv", "json"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        aria-pressed={format === f}
                        onClick={() => setFormat(f)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ring-1 transition ${
                          format === f ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                    {templateId === "full-backup" && format === "json" && (
                      <span className="self-center text-xs text-slate-500">Raw records, restorable</span>
                    )}
                  </div>
                )}

                {dest.targetLabel && (
                  <div>
                    <label htmlFor="composer-target" className="label">
                      {dest.targetLabel}
                    </label>
                    <input
                      id="composer-target"
                      className="input"
                      placeholder={destination === "email" ? "alex@example.com, sam@example.com" : dest.defaultTarget}
                      value={target}
                      onChange={(e) => setTargets((t) => ({ ...t, [destination]: e.target.value }))}
                    />
                  </div>
                )}

                {destination === "email" && (
                  <>
                    <div>
                      <label htmlFor="composer-subject" className="label">
                        Subject
                      </label>
                      <input id="composer-subject" className="input" placeholder={report.title} value={subject} onChange={(e) => setSubject(e.target.value)} />
                    </div>
                    <div>
                      <label htmlFor="composer-message" className="label">
                        Message <span className="font-normal text-slate-400">(optional)</span>
                      </label>
                      <textarea
                        id="composer-message"
                        className="input min-h-[4.5rem]"
                        placeholder="Here's this month's summary."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      {template.shareable ? "The email includes a share link to the report." : "The backup file is attached."}
                    </p>
                  </>
                )}

                {(destination === "link" || (destination === "email" && template.shareable)) && (
                  <div className="space-y-3 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-600">Link expires</span>
                      {EXPIRY_OPTIONS.map((o) => (
                        <button
                          key={o.label}
                          type="button"
                          aria-pressed={expiry === o.days}
                          onClick={() => setExpiry(o.days)}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 transition ${
                            expiry === o.days ? "bg-white text-brand-700 ring-brand-400" : "text-slate-600 ring-slate-200 hover:bg-white"
                          }`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                    {hasItemized && (
                      <label className="flex items-start gap-2 text-sm text-slate-700">
                        <input type="checkbox" className="mt-0.5" checked={includeItems} onChange={(e) => setIncludeItems(e.target.checked)} />
                        <span>
                          Include itemized expenses
                          <span className="block text-xs text-slate-500">Longer link; may be too long for a QR code.</span>
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </>
            )}
            {error && connected && <p className="error-text">{error}</p>}
          </section>
        </div>

        {/* Live preview */}
        <aside className="min-w-0 rounded-2xl bg-slate-50/70 p-4 ring-1 ring-inset ring-slate-200">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{report.title}</h3>
            <span className="text-xs text-slate-500">Live preview</span>
          </div>
          <div className="max-h-[28rem] overflow-y-auto pr-1">
            <ReportView report={report} maxRows={6} compact />
          </div>
        </aside>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          {report.recordCount} {report.recordCount === 1 ? "expense" : "expenses"} · {template.name} → {dest.name}
          {dest.targetLabel && target ? ` (${target})` : ""}
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-primary min-w-[9rem]" onClick={submit} disabled={!canSubmit}>
            {busy ? <SpinnerIcon width={16} height={16} /> : <DestinationTile id={destination} size={18} />}
            {dest.actionVerb}
            {destination === "download" ? ` ${format.toUpperCase()}` : ""}
          </button>
        </div>
      </div>
    </Modal>
  );
}
