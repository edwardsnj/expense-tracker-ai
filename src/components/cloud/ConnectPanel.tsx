"use client";

import { useState } from "react";
import { useCloud } from "@/hooks/useCloud";
import { useToast } from "@/hooks/useToast";
import { DESTINATIONS, PROVIDER_SCOPES } from "@/lib/cloud/providers";
import type { ProviderId } from "@/lib/cloud/types";
import { CheckIcon, SpinnerIcon, WalletIcon } from "../Icons";
import { DemoBadge, DestinationTile } from "./bits";

/** Simulated authorization flow. Styled as Ledgerly's own screen, not the provider's. */
export function ConnectPanel({ provider, onDone, onCancel }: { provider: ProviderId; onDone: () => void; onCancel: () => void }) {
  const { connect } = useCloud();
  const toast = useToast();
  const d = DESTINATIONS[provider];
  const [account, setAccount] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = provider === "slack" ? account.trim().length > 1 : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.trim());

  const authorize = () => {
    if (!valid || busy) return;
    setBusy(true);
    window.setTimeout(() => {
      connect(provider, account.trim());
      toast(`${d.name} connected (demo)`);
      onDone();
    }, 1200);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
          <WalletIcon />
        </span>
        <span className="flex gap-1 text-slate-300" aria-hidden>
          <span className={`h-1.5 w-1.5 rounded-full ${busy ? "animate-pulse bg-brand-400" : "bg-slate-300"}`} />
          <span className={`h-1.5 w-1.5 rounded-full ${busy ? "animate-pulse bg-brand-400 [animation-delay:150ms]" : "bg-slate-300"}`} />
          <span className={`h-1.5 w-1.5 rounded-full ${busy ? "animate-pulse bg-brand-400 [animation-delay:300ms]" : "bg-slate-300"}`} />
        </span>
        <DestinationTile id={provider} size={44} />
      </div>
      <h3 className="mt-4 text-center text-base font-semibold text-slate-900">Connect {d.name}</h3>
      <p className="mt-1 flex items-center justify-center gap-2 text-center text-xs text-slate-500">
        <DemoBadge /> Simulated sign-in. Nothing is sent to {d.name}.
      </p>

      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Ledgerly will be able to</p>
      <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
        {PROVIDER_SCOPES[provider].map((s) => (
          <li key={s} className="flex items-start gap-2">
            <CheckIcon width={16} height={16} className="mt-0.5 shrink-0 text-emerald-600" /> {s}
          </li>
        ))}
      </ul>

      <label htmlFor={`connect-${provider}`} className="label mt-4">
        {provider === "slack" ? "Workspace" : `${d.name} account email`}
      </label>
      <input
        id={`connect-${provider}`}
        className="input"
        data-autofocus
        placeholder={provider === "slack" ? "my-team" : "you@example.com"}
        value={account}
        onChange={(e) => setAccount(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && authorize()}
        disabled={busy}
      />

      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn-primary min-w-[8rem]" onClick={authorize} disabled={!valid || busy}>
          {busy ? (
            <>
              <SpinnerIcon width={16} height={16} /> Authorizing…
            </>
          ) : (
            "Authorize"
          )}
        </button>
      </div>
    </div>
  );
}
