import type { CloudState } from "./types";

/**
 * Export settings live under their own key. The prefix differs from the expense
 * key on purpose: useExpenses reloads on any "expense-tracker:" storage event.
 */
const CLOUD_KEY = "ledgerly-cloud:v1";

export const EMPTY_CLOUD_STATE: CloudState = { connections: {}, schedules: [], history: [], links: [] };

export const HISTORY_LIMIT = 100;

export function loadCloudState(): CloudState {
  if (typeof window === "undefined") return EMPTY_CLOUD_STATE;
  try {
    const raw = window.localStorage.getItem(CLOUD_KEY);
    if (!raw) return EMPTY_CLOUD_STATE;
    const parsed = JSON.parse(raw) as Partial<CloudState>;
    return {
      connections: parsed.connections && typeof parsed.connections === "object" ? parsed.connections : {},
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, HISTORY_LIMIT) : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
      lastBackup: parsed.lastBackup,
    };
  } catch {
    // Settings are rebuildable; a corrupt value shouldn't break the app.
    return EMPTY_CLOUD_STATE;
  }
}

export function saveCloudState(state: CloudState): void {
  window.localStorage.setItem(CLOUD_KEY, JSON.stringify(state));
}
