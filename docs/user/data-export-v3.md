# Share and export your expenses

Turn your expenses into reports you can download or share with a link.

> **Some of this feature is a demo.** Anything marked **Demo** only acts out what it would do. Google Sheets, Google Drive, Dropbox, OneDrive, Slack and email don't send or save anything. Downloads, share links and QR codes really work.

**To keep a real backup, download it.** See [Back up your expenses](#back-up-your-expenses).

## Find it

- **Dashboard:** select **Share & export** at the top to start an export.
- **Menu:** select **Share & export** to open the full page, with templates, links and history. On a small screen, select the cloud icon at the top right instead.

![The Dashboard, with the Share & export button outlined in red at the top right](images/data-export-v3/dashboard-share-export.png)

*The screenshots use sample data. The red outline isn't part of the app.*

![The Share & export page, with a demo notice, status cards and four report templates](images/data-export-v3/export-hub.png)

## Choose a report

| Template | What you get |
|---|---|
| **Monthly Summary** | This month or last month: totals, categories and largest purchases |
| **Category Analysis** | Spending by category, with a month-by-month table |
| **Tax Report** | Totals for each quarter of a year, plus every expense |
| **Full Backup** | Every expense you've recorded |

Select **Preview** on a template to look at it first, or **Use template** to start an export with it.

## Download a report

1. Select **Share & export** on the Dashboard, or **New export** on the Share & export page.
2. Choose a **Template** and, if shown, a time period.
3. Under **Send to**, select **Download**.
4. Choose **CSV** for a spreadsheet, or **JSON** for other software.
5. Select **Download CSV** or **Download JSON**.

Look for the file in your browser's downloads.

## Share a report with a link

1. Start an export, then choose a **Template** and time period.
2. Under **Send to**, select **Share link**.
3. Choose when the **Link expires**.
4. For a Tax Report, tick **Include itemized expenses** only if you want to share every expense.
5. Select **Create link**.

![The export window with Monthly Summary and Share link selected, and a live preview on the right](images/data-export-v3/new-export.png)

6. Select **Copy** to copy the link, **Email link** to start an email in your own mail app, or let someone scan the QR code.

![The new share link, with a Copy button and a QR code](images/data-export-v3/share-link-created.png)

The other person sees a read-only copy. They can select **Download CSV** or **Print / PDF**.

![A shared Monthly Summary as the other person sees it](images/data-export-v3/shared-report.png)

### Before you share

- **You can't take a link back.** Anyone who has it can open it until it expires. **Remove** only hides it from your own list.
- **Check what's included.** A Monthly Summary shows your largest purchases by name and amount, even when the link says "summary only". Select **Open preview** to see exactly what others will see.
- **The report doesn't update.** It shows your expenses as they were when you made the link.

To find a link again, open **Share & export** and select **Shared links**.

## Back up your expenses

1. Open the **Share & export** page.
2. Under **Backup**, select **Back up now (download)**.
3. Keep the file somewhere safe.

If the button names an app instead, such as **Back up now to Dropbox**, that backup is only a demo and **saves nothing**. To download a real one:

1. Select **New export**.
2. Choose **Full Backup**, then **Download**.
3. Select **Download JSON**.

**Don't rely on the "Backed up" message.** It also appears after a demo backup. Ledgerly also can't load a backup file back in, so the file is only a copy of your records.

## Try the demo features

### Connected apps

1. On the **Share & export** page, select **Connected apps**.
2. Select **Connect** next to an app.
3. Enter any email address, or a workspace name for Slack, then select **Authorize**.

You can use a made-up address. Ledgerly never asks for a password.

![The demo window for connecting Dropbox, marked as a simulated sign-in](images/data-export-v3/connect-app.png)

### Automations

Automations repeat an export daily, weekly or monthly. The timer is real, but nothing is delivered.

1. Select **Automations**.
2. Choose one under **Quick start**, or select **New automation**.
3. Check the details, then select **Create automation**.

Use the switch to pause one, or **Run now** to try it straight away. Automations run only while Ledgerly is open in your browser. If one is missed, it runs the next time you open Ledgerly.

![The Automations tab, with quick-start options and two automations](images/data-export-v3/automations.png)

## See past exports

Select **Activity** to see your exports and whether each one finished. "Sent" or "Completed" next to a **Demo** label means the demo finished, not that anything was delivered.

Two buttons here do real work:

- **Copy for Sheets** copies the report so you can paste it into a spreadsheet.
- **Open in mail app** starts an email in your own mail app, which you can then send.

![The Activity tab, listing demo email, Google Sheets and Dropbox exports](images/data-export-v3/activity.png)

## Common problems

**My email or upload never arrived.**
Those are demos. Use **Open in mail app**, or download the file and send it yourself.

**My Tax Report is empty.**
It starts on **Last year**. Select **This year** if that's when your expenses are from.

**Someone can't open my link.**
It may have expired or been cut off when copied. Send the whole link again, or make a new one. If you run Ledgerly on your own computer and the link starts with "localhost", it only works on that computer.

**There's no QR code.**
The link is too long. Make a new one without **Include itemized expenses**.

**I can't choose Share link.**
Full Backup can't be shared as a link. Choose another template, or download it.

**The Share & export button on the Dashboard is faded.**
You have no expenses yet. Add one with **Add expense** first.

**An export says "Failed".**
The message beside it says why. Usually the app wasn't connected, or Ledgerly was closed or reloaded before the export finished.

---

For technical details, see the [developer guide](../dev/data-export-v3.md).
