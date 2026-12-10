import type { DestinationId, ProviderId } from "./types";

export interface DestinationInfo {
  id: DestinationId;
  name: string;
  /** Shown under the name in pickers. */
  blurb: string;
  /** Short monogram for the tile; no third-party logos are used. */
  monogram: string;
  /** Tile background. */
  tint: string;
  provider?: ProviderId;
  /** Real actions run immediately in the browser; simulated ones run as demo background jobs. */
  simulated: boolean;
  targetLabel?: string;
  defaultTarget?: string;
  actionVerb: string;
}

export const DESTINATIONS: Record<DestinationId, DestinationInfo> = {
  download: { id: "download", name: "Download", blurb: "Save a file to this device", monogram: "↓", tint: "#334155", simulated: false, actionVerb: "Download" },
  link: { id: "link", name: "Share link", blurb: "Read-only link + QR code", monogram: "🔗", tint: "#4f46e5", simulated: false, actionVerb: "Create link" },
  email: {
    id: "email",
    name: "Email",
    blurb: "Send to people",
    monogram: "@",
    tint: "#0e7490",
    simulated: true,
    targetLabel: "To",
    defaultTarget: "",
    actionVerb: "Send",
  },
  "google-sheets": {
    id: "google-sheets",
    provider: "google-sheets",
    name: "Google Sheets",
    blurb: "Sync to a spreadsheet",
    monogram: "GS",
    tint: "#188038",
    simulated: true,
    targetLabel: "Spreadsheet",
    defaultTarget: "Ledgerly expenses",
    actionVerb: "Sync",
  },
  "google-drive": {
    id: "google-drive",
    provider: "google-drive",
    name: "Google Drive",
    blurb: "Save to a folder",
    monogram: "GD",
    tint: "#1a73e8",
    simulated: true,
    targetLabel: "Folder",
    defaultTarget: "My Drive/Ledgerly",
    actionVerb: "Upload",
  },
  dropbox: {
    id: "dropbox",
    provider: "dropbox",
    name: "Dropbox",
    blurb: "Save to a folder",
    monogram: "Db",
    tint: "#0061fe",
    simulated: true,
    targetLabel: "Folder",
    defaultTarget: "/Apps/Ledgerly",
    actionVerb: "Upload",
  },
  onedrive: {
    id: "onedrive",
    provider: "onedrive",
    name: "OneDrive",
    blurb: "Save to a folder",
    monogram: "OD",
    tint: "#0364b8",
    simulated: true,
    targetLabel: "Folder",
    defaultTarget: "Documents/Ledgerly",
    actionVerb: "Upload",
  },
  slack: {
    id: "slack",
    provider: "slack",
    name: "Slack",
    blurb: "Post to a channel",
    monogram: "Sl",
    tint: "#611f69",
    simulated: true,
    targetLabel: "Channel",
    defaultTarget: "#finances",
    actionVerb: "Post",
  },
};

export const DESTINATION_ORDER: DestinationId[] = ["download", "link", "email", "google-sheets", "google-drive", "dropbox", "onedrive", "slack"];
export const PROVIDER_ORDER: ProviderId[] = ["google-sheets", "google-drive", "dropbox", "onedrive", "slack"];

export const PROVIDER_SCOPES: Record<ProviderId, string[]> = {
  "google-sheets": ["Create spreadsheets in your Drive", "Update spreadsheets Ledgerly created"],
  "google-drive": ["Create files in a Ledgerly folder", "See files Ledgerly created"],
  dropbox: ["Write to /Apps/Ledgerly", "See files in /Apps/Ledgerly"],
  onedrive: ["Create files in Documents/Ledgerly", "See files Ledgerly created"],
  slack: ["Post messages to channels you choose", "Upload files to those channels"],
};

/** Background stages shown for simulated jobs. */
export function jobStages(destination: DestinationId, format: string): string[] {
  const d = DESTINATIONS[destination];
  switch (destination) {
    case "email":
      return ["Preparing report", "Rendering email", "Sending"];
    case "google-sheets":
      return ["Preparing report", "Connecting to Google Sheets", "Writing sheets", "Formatting"];
    case "slack":
      return ["Preparing report", "Connecting to Slack", "Posting message"];
    default:
      return ["Preparing report", `Generating ${format.toUpperCase()}`, `Connecting to ${d.name}`, "Uploading", "Verifying"];
  }
}

export function isValidEmailList(value: string): boolean {
  const list = value.split(/[,;\s]+/).filter(Boolean);
  return list.length > 0 && list.every((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
}
