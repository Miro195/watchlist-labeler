# Watchlist Labeler

Merge TradingView watchlists into a local symbol library. Check a row to select it for export, or open the row to edit its labels, scores and notes. Imported symbols keep their existing labels.

![Watchlist Labeler demo](docs/screenshot.png)

## Try it locally

Open `index.html` in a browser. The demo works directly from disk and uses browser storage for edits. The starter file and its offline copy contain 13 entries for 12 distinct symbols. NVIDIA appears twice.

1. On first open, the import summary shows 12 additions and one duplicate. Open **Help / Settings** for separate counts of duplicates within an input and symbols already in the library.
2. Select NVIDIA, choose **Edit**, and add the label `demo_review`. Type that label in **Query** to find the edited row.
3. Clear the query and select the **GPU** label filter. Check one row to copy or export just that symbol. **Export filtered TXT** writes all matching symbols in TradingView's comma-separated format.
4. In **Help / Settings**, import another text file or paste symbols. **Export full backup** saves symbols, labels, notes, names and saved views as JSON. **Import full backup** restores them.

## Files and tests

- `input/demo-watchlist.txt` contains the synthetic starter list.
- `index.html`, `styles.css` and `app.js` implement the static interface, import parser, filter engine, local storage and exports.
- `tools/` contains the import, label editing, filtering, sorting, export and backup checks.

Run `npm test` with Node.js 20 or newer. The test scripts use Node's built-in modules and run offline.

[Live demo](https://mirkovy-napady.web.app/builders)
