# Data export v3: developer guide

User guide: [Share and export your expenses](../user/data-export-v3.md)

**Status:** on branch `feature-data-export-v3`, not merged into `main`. It is one of three alternative export implementations.

## Overview

v3 adds a Share & export hub: report templates, share links with QR codes, connected apps, scheduled automations and an activity history. The app still has no backend, so part of the feature is simulated.

| Real | Simulated |
|---|---|
| CSV and JSON downloads | Google Sheets, Google Drive, Dropbox, OneDrive and Slack |
| Share links and QR codes | Sending email |
| Copy for Sheets (clipboard) | Connecting an account |
| Open in mail app (`mailto:`) | Keeping a set number of versions |
| Printing a shared report | |
| The automation timer | The delivery an automation makes |

Simulated jobs move through timed stages and send nothing. The UI marks them with `DemoBadge`.

The Expenses page keeps its existing **Export CSV** button. There are no new runtime dependencies.

## Data flow

```
ExportComposer, "Back up now" or an automation
  → useCloud().runExport(request)
      → buildReport(expenses, templateId, periodId)   format-independent Report
      → serialize(report, format, expenses)           CSV or JSON text
      → link, or email with a shareable template:
          encodeSharePayload(...) → shareUrl(fragment)
      → download: downloadText(...), job done at once
      → link: job done at once
      → email or app: job "running", then timed stages, then "done"
      → job added to history

/share#r=1.z.<data>
  → decodeSharePayload(location.hash) → expiry check → ReportView
```

## Key files

### Routes and UI

| File | Role |
|---|---|
| [src/app/export/page.tsx](../../src/app/export/page.tsx) | The hub at `/export`. The open tab is stored in `?tab=`. |
| [src/app/share/page.tsx](../../src/app/share/page.tsx) | Read-only viewer at `/share` |
| [src/components/AppShell.tsx](../../src/components/AppShell.tsx) | Owns the composer, adds `openShare(preset?: ComposerPreset)` to `useExpenseModal()`, and renders `/share` without navigation |
| [src/components/cloud/ExportComposer.tsx](../../src/components/cloud/ExportComposer.tsx) | Template, destination and options dialog with a live preview |
| [src/components/cloud/ReportView.tsx](../../src/components/cloud/ReportView.tsx) | Renders any `Report`, in previews and the viewer |
| [src/components/cloud/ShareResult.tsx](../../src/components/cloud/ShareResult.tsx) | The created link, QR code and actions. Also exports `mailtoHref` and `useCopy`. |
| [src/components/cloud/ScheduleDialog.tsx](../../src/components/cloud/ScheduleDialog.tsx) | Automation editor and the quick-start `RECIPES` |
| [src/components/cloud/ConnectPanel.tsx](../../src/components/cloud/ConnectPanel.tsx) | Simulated authorization |
| [src/components/cloud/bits.tsx](../../src/components/cloud/bits.tsx) | `DestinationTile`, `DemoBadge`, `QrCode`, `SyncBadge` |

### State

[src/hooks/useCloud.tsx](../../src/hooks/useCloud.tsx) provides `CloudProvider`, which sits inside `ExpensesProvider`, and `useCloud()`. The main entry point is:

```ts
runExport(req: ExportRequest): Promise<{ job: ExportJob; link?: SharedLink }>
```

It also exposes `connect`, `disconnect`, `saveSchedule`, `deleteSchedule`, `setScheduleEnabled`, `runScheduleNow`, `removeLink`, `clearHistory`, and the derived `activeJobs` and `sync` values.

### Logic in `src/lib/cloud/`

| File | Main exports |
|---|---|
| [templates.ts](../../src/lib/cloud/templates.ts) | `TEMPLATES`, `TEMPLATE_ORDER`, `buildReport(expenses, templateId, periodId, now?): Report` |
| [serialize.ts](../../src/lib/cloud/serialize.ts) | `serialize`, `reportToCsv`, `reportToTsv`, `reportToJson`, `backupToJson`, `slugFilename`, `downloadText` |
| [share.ts](../../src/lib/cloud/share.ts) | `encodeSharePayload(payload): Promise<string>`, `decodeSharePayload(fragment): Promise<SharePayload>`, `shareUrl`, `summaryOnly` |
| [qr.ts](../../src/lib/cloud/qr.ts) | `encodeQr(text: string, minEcc?: "L" \| "M"): boolean[][]` |
| [schedule.ts](../../src/lib/cloud/schedule.ts) | `nextRun(schedule, after): Date`, `describeSchedule`, `formatRelative` |
| [providers.ts](../../src/lib/cloud/providers.ts) | `DESTINATIONS`, `PROVIDER_SCOPES`, `jobStages`, `isValidEmailList` |
| [storage.ts](../../src/lib/cloud/storage.ts) | `loadCloudState`, `saveCloudState`, `HISTORY_LIMIT` |
| [types.ts](../../src/lib/cloud/types.ts) | All shared types |

## Templates

| Template | Periods (first is the default) | Shareable |
|---|---|---|
| Monthly Summary | This month, Last month | Yes |
| Category Analysis | Last 3 months, Last 6 months, This year, All time | Yes |
| Tax Report | Last year, This year | Yes |
| Full Backup | All time | No |

Each template returns a `Report` with metrics, insights and tables. To add one, extend `TemplateId`, then add it to `TEMPLATES` and `TEMPLATE_ORDER`.

## Data shapes and storage

`CloudState` is saved as JSON in `localStorage` under `ledgerly-cloud:v1`:

| Field | Contents |
|---|---|
| `connections` | Account name, connection time and last sync, per app |
| `schedules` | Automations, including `nextRunAt` and `lastRunAt` |
| `history` | Up to 100 `ExportJob` records |
| `links` | Created links, including full URLs |
| `lastBackup` | Time and a fingerprint of the expenses |

The key avoids the `expense-tracker:` prefix because `useExpenses` reloads on storage events for that prefix. The `Expense` type and its storage are unchanged.

### File formats

- **CSV** has a title, period and generation time, then each table under its own heading. It is a report, not one flat table. It has a UTF-8 byte-order mark, and text cells are guarded against formula injection.
- **JSON** contains the report. Full Backup is different: `{ app, schemaVersion, exportedAt, expenses }`, with the raw records.

### Share links

A link has the form `/share#r=1.<z|u>.<base64url>`, where `z` is compressed with `deflate-raw` and `u` is uncompressed. The payload is `{ report, createdAt, expiresAt }`. Browsers don't send the part after `#` to a server.

## Design decisions

- **One report model.** Previews, files and share links all start from the same `Report`.
- **Links carry their data.** This works without a server, but links can't be revoked and expiry is only checked by the viewer. Someone with the link could decode it after it expires.
- **Automations run in the tab.** A 30-second timer runs what's due. A run missed while the app was closed happens once at the next launch. Re-enabling a paused automation starts from now.
- **Disconnecting pauses.** Automations that use a disconnected app are paused, so they don't fail on every run.
- **QR level L.** Lower error correction keeps long links less dense.

## Known issues

Found while running the app for this guide, or by reading the code. None has been fixed.

1. **Simulated backups count as real.** After a simulated Full Backup to an app, the status changes to "Backed up" and "All changes backed up", although no copy exists. `runExport` sets `lastBackup` without checking `simulated`. Once a storage app is connected, **Back up now** also uses it instead of downloading.
2. **"Summary only" links include purchases.** `summaryOnly` drops only tables marked `itemized`. Monthly Summary's "Largest purchases" table isn't marked, so up to five descriptions and amounts are shared.
3. **Backups can't be restored in the app.** The UI says "ready to restore" and "restorable", but there is no import.
4. **Automated email links never expire.** `runSchedule` passes no `expiresInDays`, and each run adds a link to **Shared links**.
5. **Backup emails can't attach the file.** The composer says the backup file is attached, but sending is simulated and `mailto:` can't carry attachments.
6. **Recent times can read as future.** "Last backup in a moment" appears just after a backup, because `useNow` refreshes only every 30 seconds.
7. **Long amounts are cut off** in the composer's preview, for example "$989…".

## Edge cases and limitations

- **Two open tabs can conflict.** `useCloud` doesn't listen for storage events, so each tab saves over the other's settings, and both can run the same automation. This comes from the code and wasn't tested.
- Jobs still running when the page reloads are marked "Failed" as interrupted.
- An automation for an app that isn't connected fails with "isn't connected".
- This month's summary compares a partial month with the whole previous month.
- **Copy for Sheets** rebuilds the report from current data, not the data at export time.
- Retention ("keeps 10") is shown but does nothing.
- Links use the current site address. A link made on `localhost` opens only on that computer.
- If a link is too long for a QR code, a message appears instead.
- On small screens the hub isn't in the bottom navigation. It opens from the cloud icon in the header.

## Testing

There are no automated tests. On 2026-12-22, a production build was run in headless Chrome with 149 sample expenses. This was the feature's first recorded browser run, and there were no page errors.

- **Share links:** creating, copying and opening in a separate browser session worked, with no requests to other sites. Expired and cut-off links showed the right messages, and a removed link still opened.
- **QR codes:** `encodeQr` matched the `qrcode` npm package exactly at 10 lengths from 5 to 2,424 characters. ZXing read the code from the app's real screen. jsQR couldn't read version 23 codes from either encoder, so don't use it to test this size.
- **Files:** the shared report's CSV and the Full Backup JSON (149 records) had the expected contents.
- **Simulated jobs:** Dropbox, Google Sheets and email jobs completed, and the clipboard and `mailto:` output was correct.
- **Automations:** creating, running now, catching up on a missed run, interruption by a reload, and pausing on disconnect all worked.

Not tested: scanning with a phone, printing, opening the CSV in a spreadsheet app, Firefox, Safari and real mobile devices.
