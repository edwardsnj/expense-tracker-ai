"use client";

import { useState } from "react";
import { useNow } from "@/hooks/useCloud";
import { formatRelative } from "@/lib/cloud/schedule";
import { byteSize, formatBytes } from "@/lib/cloud/serialize";
import type { SharedLink } from "@/lib/cloud/types";
import { CheckIcon } from "../Icons";
import { QrCode } from "./bits";

export function mailtoHref(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to).replace(/%40/g, "@").replace(/%2C/g, ",")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function useCopy(): [boolean, (text: string) => Promise<void>] {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return [copied, copy];
}

/** The created link, with copy, QR code and hand-off actions. */
export function ShareResult({ link }: { link: SharedLink }) {
  const [copied, copy] = useCopy();
  const now = useNow();
  const size = byteSize(link.url);

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_auto]">
      <div className="min-w-0 space-y-4">
        <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
            <CheckIcon width={16} height={16} strokeWidth={2.5} />
          </span>
          <span>
            <span className="font-semibold">Link ready.</span> Anyone with it can view a read-only snapshot of{" "}
            <span className="font-medium">{link.title}</span>.
          </span>
        </div>

        <div>
          <label htmlFor="share-url" className="label">
            Share link
          </label>
          <div className="flex gap-2">
            <input id="share-url" readOnly className="input font-mono text-xs" value={link.url} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn-primary shrink-0" onClick={() => copy(link.url)} data-autofocus>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {formatBytes(size)} · {link.includesItems ? "includes itemized rows" : "summary only"} ·{" "}
            {link.expiresAt ? `expires ${formatRelative(link.expiresAt, now)}` : "never expires"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a className="btn-secondary" href={link.url} target="_blank" rel="noopener noreferrer">
            Open preview
          </a>
          <a className="btn-secondary" href={mailtoHref("", link.title, `Here's my ${link.title} from Ledgerly:\n\n${link.url}\n`)}>
            Email link
          </a>
        </div>

        <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200">
          <span className="font-semibold text-slate-700">How this works:</span> the report is compressed into the link itself,
          after the <code className="rounded bg-white px-1">#</code>. Browsers never send that part to a server, so no copy is uploaded
          anywhere. It also means a link can&apos;t be revoked once shared; expiry is checked when it&apos;s opened.
        </p>
      </div>

      <div className="flex flex-col items-center gap-2">
        <QrCode value={link.url} size={240} label={`QR code for ${link.title}`} />
        <p className="text-xs text-slate-500">Scan to open on a phone</p>
      </div>
    </div>
  );
}
