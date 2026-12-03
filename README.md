# Monthly Important Document (MID)

A single-page web app for preparing monthly school documents. Open `index.html` in a browser (Chrome recommended). No installation is needed.

## Tabs

- **Return**: Monthly Return, two A3 landscape pages.
  - Enter working days, leave, pay and student data for each month. A new month starts from a copy of the last saved month.
  - Calculated automatically: the date range, leave totals for the year, DA (38%), gross pay, deductions, net pay, student totals and the attendance total.
  - Fonts follow the docx: SolaimanLipi for Bangla and Aparajita for English values. They are used when installed on the computer, or when uploaded once under Return → *ফন্ট*. Otherwise Noto Serif Bengali and Times are used.
- **IFA Report**: Monthly Compliance Report of IFA Supplementation, one month per A4 page.
  - Type **≥ 4 tablet** for each class. **0 tablet** is calculated as Enrolled − ≥ 4 tablet, and 1-3 tablet is always 0.
  - A month can be marked as *Vacation* or *Nil (all 00)*.
  - Includes data from April 2023 to October 2026.
- **Forwarding**: U.C. forwarding letter for the Mid-Day Meal. The month and year change per letter, and the Ref No. and Date are saved for each month.

Each page can be downloaded as a PDF (A4 for IFA and Forwarding, A3 for Return), or printed.

## Files

```
index.html          page structure (tabs, forms)
css/base.css        layout, controls, A4 paper
css/forwarding.css  forwarding letter
css/ifa.css         IFA booklet page
css/return.css      Monthly Return (A3) and its fonts
css/print.css       print / page sizes
js/data.js          constants and IFA data from the booklet
js/core.js          storage, helpers, month selection, tabs
js/pdf.js           PDF download and print
js/forwarding.js    Forwarding tab
js/ifa.js           IFA tab
js/return.js        Monthly Return tab
js/fonts.js         SolaimanLipi / Aparajita upload
js/backup.js        Backup / Restore
js/main.js          start-up
```

Plain HTML, CSS and JavaScript with no build step: the app still opens by double-clicking `index.html`.

## Data

Data is saved in the browser (localStorage). Use **Backup** to download a copy, and **Restore** to load it on another computer or browser.

Signature and stamp images are not included. Add them under Forwarding → *School & letter settings*.
