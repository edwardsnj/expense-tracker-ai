"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ReportView } from "@/components/cloud/ReportView";
import { WalletIcon } from "@/components/Icons";
import { decodeSharePayload, type SharePayload } from "@/lib/cloud/share";
import { downloadText, reportToCsv, slugFilename } from "@/lib/cloud/serialize";

type ViewState = { status: "loading" } | { status: "error"; message: string } | { status: "expired"; payload: SharePayload } | { status: "ok"; payload: SharePayload };

/** Read-only viewer for share links. The report is decoded from the URL fragment; nothing is fetched. */
export default function SharePage() {
  const [view, setView] = useState<ViewState>({ status: "loading" });

  useEffect(() => {
    const load = () => {
      const hash = window.location.hash;
      if (!hash || hash === "#") {
        setView({ status: "error", message: "This link is missing its report. Ask the sender for the full link." });
        return;
      }
      decodeSharePayload(hash)
        .then((payload) => {
          const expired = payload.expiresAt !== null && new Date(payload.expiresAt) <= new Date();
          setView({ status: expired ? "expired" : "ok", payload });
          document.title = `${payload.report.title} · Ledgerly`;
        })
        .catch((err: Error) => setView({ status: "error", message: err.message || "This link couldn't be read." }));
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <WalletIcon width={18} height={18} />
            </span>
            <span className="font-semibold text-slate-900">Ledgerly</span>
          </Link>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Shared report · read-only</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {view.status === "loading" && <p className="text-sm text-slate-500">Opening report…</p>}

        {view.status === "error" && <Notice title="Can't open this link" body={view.message} />}

        {view.status === "expired" && (
          <Notice
            title="This link has expired"
            body={`The sender set it to expire on ${new Date(view.payload.expiresAt!).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Ask them for a new link.`}
          />
        )}

        {view.status === "ok" && (
          <div className="card p-5 sm:p-8">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{view.payload.report.title}</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Snapshot from {new Date(view.payload.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                  {view.payload.expiresAt &&
                    ` · available until ${new Date(view.payload.expiresAt).toLocaleDateString("en-US", { dateStyle: "medium" })}`}
                </p>
              </div>
              <div className="flex gap-2 print:hidden">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    downloadText("﻿" + reportToCsv(view.payload.report), "text/csv;charset=utf-8", slugFilename(view.payload.report, "csv"))
                  }
                >
                  Download CSV
                </button>
                <button type="button" className="btn-secondary" onClick={() => window.print()}>
                  Print / PDF
                </button>
              </div>
            </div>
            <ReportView report={view.payload.report} />
          </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-500 print:hidden">
          The data in this report travels inside the link itself. Ledgerly has no server, so nothing was uploaded to open it.
        </p>
      </main>
    </div>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">{body}</p>
      <Link href="/" className="btn-secondary mt-5">
        Go to Ledgerly
      </Link>
    </div>
  );
}
