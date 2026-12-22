# Export your expenses

Save your expenses as a spreadsheet file, a printable report or a data file. You choose which expenses to include and can check them before you download.

You can start from two places:

- **Dashboard:** select **Export data**. This starts with all your expenses.
- **Expenses:** select **Export…**. This starts with whatever your list is showing.

Exporting doesn't change or delete anything in Ledgerly.

![The Dashboard, with the Export data button outlined in red at the top right](images/data-export-v2/dashboard-export-data.png)

*The screenshots use sample data. The red outlines aren't part of the app.*

## Choose a format

| Format | Best for |
|---|---|
| **CSV** | Opening in Excel, Numbers or Google Sheets |
| **PDF** | Printing or sharing a finished report |
| **JSON** | Moving your data into other software |

If you're not sure, choose CSV for a spreadsheet or PDF for something to read.

## Export all your expenses

1. Open **Dashboard** and select **Export data**.
2. Under **Format**, choose **CSV**, **JSON** or **PDF**.
3. Select the export button at the bottom. Its name matches your format, such as **Export CSV**.

The panel closes, and a message confirms how many expenses were exported and the file's name. Look for the file in your browser's downloads.

![The Dashboard with a message at the bottom right saying 149 expenses were exported](images/data-export-v2/export-complete.png)

## Export only some expenses

1. Open the export panel from **Dashboard** or **Expenses**.
2. Under **Date range**, choose a shortcut such as **Last month**, or set your own **Start date** and **End date**.
3. Under **Categories**, untick any you don't want. Use **Clear** to untick them all, or **Select all** to bring them back.
4. Under **Refine**, type a word or amount to include only matching expenses. You can also change the order with **Sort rows by**.
5. Check the summary and **Preview**. They update as you make changes.
6. Select the export button.

![The export panel set to PDF, the last 90 days and three categories, with a summary and preview on the right](images/data-export-v2/export-drawer.png)

On a small screen, the summary and preview are below the options. Scroll down to see them.

## Export what's in your list

1. Open **Expenses** and filter or sort the list as you like.
2. Select **Export…**.
3. Choose a format, change any options, then select the export button.

The panel starts with the same filters and order as your list.

![The Expenses page filtered to Food, with the Export… button outlined in red at the top right](images/data-export-v2/expenses-export.png)

## Name your file

Ledgerly suggests a name based on your dates. To use your own, type it under **File name**. You don't need to add the ending, such as .csv. To go back to the suggestion, select **Use suggested**.

## What the PDF looks like

The report shows your chosen dates and categories, a summary, a total for each category, and a table of every expense included.

![The first page of a PDF expense report, with a summary, category totals and a list of transactions](images/data-export-v2/pdf-report.png)

## Tips

- Press **Ctrl+Enter** to export, or **Cmd+Enter** on a Mac.
- To leave without exporting, select **Cancel** or press **Esc**.
- Your choices aren't remembered. The panel starts fresh each time you open it.

## Common problems

**The Export data or Export… button is faded.**
You have no expenses yet. Add one with **Add expense** first.

**The export button inside the panel is faded.**
Nothing matches your options, or something needs fixing. Look for a message in red. If there isn't one, choose a wider date range, more categories or a different search word.

**My search includes expenses I didn't expect.**
The search also looks at category names. Searching for "food" finds everything in the Food category.

**The Date column shows ######## in Excel.**
The column is too narrow to show the dates. Double-click the line between the A and B column headings to widen it.

**A description in my spreadsheet starts with an extra apostrophe (').**
Ledgerly adds it when a description begins with a symbol such as =, +, - or @, so your spreadsheet doesn't treat the text as a formula. You can delete it.

**My PDF shows question marks or cuts off a description.**
PDFs can't show emoji or some alphabets, and long descriptions are shortened to fit. Use CSV to get the full text.

**Some of my expenses are missing.**
First check the dates, categories and search in the export panel. Ledgerly also keeps expenses only in the browser where you entered them, so export from that same browser and device.

**Can I load the file back into Ledgerly?**
No. Ledgerly can't import files.

---

For technical details, see the [developer guide](../dev/data-export-v2.md).
