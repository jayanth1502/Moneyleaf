# Moneyleaf

*Track spending, grow savings. Private, offline, no login.*

A simple money book for two people. Track your monthly salary and spending,
keep separate spaces for things like savings, and back everything up to a file.

Made by **SJ** · © 2026

## What it does

**Spaces**
- Separate tabs at the top, e.g. *Monthly*, *Savings*, *Goa trip*. Make as many as you like.
- Two kinds:
  - **Monthly budget**: salary each month, spending, budgets and a savings goal.
  - **Simple list**: a running total with an optional target (good for savings).

**Monthly budget**
- Set the salary for each month.
- **−** to record spending, **+** to record money coming in.
- Big "left this month" number with a spend bar.
- Savings goal: shows if you're on track or how much you're short.
- Category budgets: bars turn amber at 70% and red at 85%.
- Where it went (by category) and how you paid (UPI, cash, card...), as **bars or a pie chart**.
- Tap any category, payment method or pie slice to see its details: entries, total, share, biggest spend and budget.

**Simple list**
- Add or take out money with a note, category and date (today by default).
- Running total and progress towards a target.

**Everywhere**
- Edit or delete any entry (with undo).
- Your own categories and payment methods.
- Year view: in vs out for every month, plus totals.
- Search across all months.
- Light, dark or match the phone.
- Works offline and installs to the home screen.

**PDF reports**
- Export a clean PDF for this month or any custom dates (with quick picks: last month, last 3 months, this year).
- Includes totals, where it went, how you paid, and every entry, with page numbers.

**Backup**
- Download a .zip (everything) or a .csv (opens in Excel / Google Sheets).
- Share the backup to WhatsApp or Drive.
- Restore on any phone: add to what's there (no duplicates) or replace everything.

## Privacy

- No account, no server, no tracking.
- Data is stored only in the phone's browser storage. This repository never contains anyone's data.
- The app loads only its own files (plus Google Fonts). A strict Content-Security-Policy blocks everything else.

## Files

| File | What it is |
|---|---|
| `index.html` | Page layout |
| `style.css` | Colours and design (light + dark) |
| `app.js` | All the app logic |
| `sw.js` | Offline support. Change `CACHE` when you update files |
| `manifest.webmanifest` | App name and icons for installing |
| `_headers` | Security headers (used by Netlify) |
| `jszip.min.js` | Third-party library for .zip backups (MIT) |
| `jspdf.min.js`, `jspdf-autotable.min.js` | Third-party libraries for PDF reports (MIT) |
| `pdf-fonts.js` | Font for PDFs, so the ₹ sign prints correctly |

## Running it

Open `index.html` in a browser, or run `python3 -m http.server` in this folder
and go to http://localhost:8000.

To put it online, upload the folder to Netlify or GitHub Pages, then open the link
on your phone and choose **Install app** / **Add to Home Screen**.

## Note for updates

Don't change the storage key `'moneyleaf'` in `app.js`. That's where each phone keeps its data.

## License

Copyright (c) 2026 SJ. All rights reserved. See [LICENSE](LICENSE).
