import type { Report } from "./types";

/**
 * Share links carry the report itself in the URL fragment (after "#"), compressed.
 * Browsers never send the fragment to a server, so nothing is uploaded anywhere:
 * whoever has the link has the data. That also means a link can't be revoked.
 *
 * Format: /share#r=1.<z|u>.<base64url>  (z = deflate-raw, u = uncompressed)
 */

export interface SharePayload {
  report: Report;
  createdAt: string;
  expiresAt: string | null;
}

const VERSION = "1";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const canCompress = () => typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";

export async function encodeSharePayload(payload: SharePayload): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(payload));
  if (canCompress()) {
    try {
      return `r=${VERSION}.z.${toBase64Url(await pipe(json, new CompressionStream("deflate-raw")))}`;
    } catch {
      // Older engines without deflate-raw fall through to uncompressed.
    }
  }
  return `r=${VERSION}.u.${toBase64Url(json)}`;
}

export async function decodeSharePayload(fragment: string): Promise<SharePayload> {
  const match = /^#?r=(\d+)\.([zu])\.([A-Za-z0-9_-]+)$/.exec(fragment.trim());
  if (!match || match[1] !== VERSION) throw new Error("This link isn't a valid Ledgerly share link.");
  let payload: SharePayload;
  try {
    const bytes = fromBase64Url(match[3]);
    const json = match[2] === "z" ? await pipe(bytes, new DecompressionStream("deflate-raw")) : bytes;
    payload = JSON.parse(new TextDecoder().decode(json)) as SharePayload;
  } catch {
    throw new Error("This link is damaged or incomplete. Check that it was copied in full.");
  }
  if (!payload?.report?.title || !Array.isArray(payload.report.tables)) throw new Error("This link's report data is incomplete.");
  return payload;
}

export function shareUrl(fragment: string): string {
  return `${window.location.origin}/share#${fragment}`;
}

/** Drop itemized tables, for a shorter link (and a QR code that fits). */
export function summaryOnly(report: Report): Report {
  return { ...report, tables: report.tables.filter((t) => !t.itemized) };
}
