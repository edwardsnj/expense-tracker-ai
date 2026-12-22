# Export your expenses

Save a copy of all your expenses as a file you can open in Excel or another spreadsheet app.

The **Export Data** button is at the top of the **Dashboard**. It saves every expense you've recorded, newest first. Exporting doesn't change or delete anything in Ledgerly.

![The Dashboard, with the Export Data button outlined in red at the top right](images/data-export-v1/dashboard-export-data.png)

*The screenshots use sample data. The red outlines aren't part of the app.*

## Export all your expenses

1. Open **Dashboard** from the menu. The menu is on the left on a wide screen and along the bottom on a small one.
2. Select **Export Data**.
3. If your browser asks, choose where to save the file. Otherwise, look in your browser's usual downloads folder.

The file is named with today's date, such as `expenses-2026-12-22.csv`.

Ledgerly doesn't show a message when the export finishes, so check your browser's downloads. In Chrome, the list looks like this:

![Chrome's download history, listing the file expenses-2026-12-22.csv](images/data-export-v1/downloads-list.png)

## Open the file

1. Find the file in your downloads.
2. Open it with your spreadsheet app.

You'll see one row per expense, with these columns:

| Column | Example |
|---|---|
| Date | 2026-12-08 |
| Category | Food |
| Amount | 12.50 (US dollars) |
| Description | Team lunch |

Your spreadsheet app may display dates and amounts in its own style. For example, Excel can show 45.00 as 45.

![The first rows of an exported file in Excel, with Date, Category, Amount and Description columns](images/data-export-v1/spreadsheet.png)

*The start of an exported file in Excel, with the columns widened to fit.*

## Export only some expenses

**Export Data** always saves everything. To save only part of your list:

1. Open **Expenses** from the menu.
2. Use the search box and filters until the list shows what you want.
3. Select **Export CSV**.

The file contains the expenses that match your filters, in the order you've sorted them. This includes any you'd need **Show more** to see.

![The Expenses page filtered to Food, with the Export CSV button outlined in red at the top right](images/data-export-v1/expenses-export-csv.png)

## Common problems

**The Export Data button is faded and won't respond.**
There are no expenses to export. Add one with **Add expense** first.

**I selected the button and nothing seemed to happen.**
Check your browser's downloads list and whether it is blocking downloads. Then try again.

**Some of my expenses are missing.**
Ledgerly keeps expenses only in the browser where you entered them. Export from that same browser and device.

**The Date column shows ######## in Excel.**
The column is too narrow to show the dates. Double-click the line between the A and B column headings to widen it.

**A description starts with an extra apostrophe (').**
Ledgerly adds it when a description begins with a symbol such as =, +, - or @, so your spreadsheet doesn't treat the text as a formula. You can delete it.

**Can I load the file back into Ledgerly?**
No. Ledgerly can't import files, so the export is only for your own records.

---

For technical details, see the [developer guide](../dev/data-export-v1.md).
