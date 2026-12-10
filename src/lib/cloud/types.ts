/** A rendered, format-independent report produced by a template. */
/** "change" is a signed percentage, e.g. +12%. */
export type ColumnKind = "text" | "date" | "currency" | "number" | "percent" | "change";

export interface ReportColumn {
  label: string;
  kind: ColumnKind;
}

export type Cell = string | number | null;

export interface ReportTable {
  id: string;
  title: string;
  columns: ReportColumn[];
  rows: Cell[][];
  footer?: Cell[];
  /** Itemized tables can be left out of share links to keep them short. */
  itemized?: boolean;
}

export interface Report {
  templateId: TemplateId;
  title: string;
  periodLabel: string;
  from: string;
  to: string;
  generatedAt: string;
  recordCount: number;
  metrics: { label: string; value: string; hint?: string }[];
  insights: string[];
  tables: ReportTable[];
  note?: string;
}

export type TemplateId = "monthly-summary" | "category-analysis" | "tax-report" | "full-backup";
export type FileFormat = "csv" | "json";

export type ProviderId = "google-sheets" | "google-drive" | "dropbox" | "onedrive" | "slack";
/** Where an export goes. "download" and "link" are real; the rest are simulated. */
export type DestinationId = "download" | "link" | "email" | ProviderId;

export interface Connection {
  account: string;
  connectedAt: string;
  lastSyncAt?: string;
}

export type JobStatus = "running" | "done" | "failed";

export interface ExportJob {
  id: string;
  templateId: TemplateId;
  periodId: string;
  title: string;
  destination: DestinationId;
  /** Email recipients, folder, spreadsheet or channel. */
  target?: string;
  format: FileFormat;
  trigger: "manual" | "schedule";
  scheduleName?: string;
  status: JobStatus;
  stage: string;
  progress: number;
  createdAt: string;
  finishedAt?: string;
  records: number;
  bytes: number;
  filename: string;
  simulated: boolean;
  linkId?: string;
  error?: string;
}

export type Frequency = "daily" | "weekly" | "monthly";

export interface Schedule {
  id: string;
  name: string;
  templateId: TemplateId;
  periodId: string;
  destination: Exclude<DestinationId, "download" | "link">;
  target: string;
  format: FileFormat;
  frequency: Frequency;
  hour: number;
  weekday: number;
  dayOfMonth: number;
  retention: number;
  enabled: boolean;
  createdAt: string;
  lastRunAt?: string;
  nextRunAt: string;
}

export interface SharedLink {
  id: string;
  title: string;
  templateId: TemplateId;
  url: string;
  createdAt: string;
  expiresAt: string | null;
  includesItems: boolean;
}

export interface CloudState {
  connections: Partial<Record<ProviderId, Connection>>;
  schedules: Schedule[];
  history: ExportJob[];
  links: SharedLink[];
  lastBackup?: { at: string; fingerprint: string };
}
