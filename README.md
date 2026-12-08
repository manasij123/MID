# Monthly Important Document (MID)

A web app for preparing monthly school documents. It is plain HTML, CSS and JavaScript with no build step: `index.html` also opens by double-clicking.

## Tabs

- **Dashboard**: which document is done in which month of the year. Click a cell to open that document and month.
- **Return**: Monthly Return, two A3 landscape pages.
  - The form is in four steps: this month, teachers, students, school. A step shows ✓ when its main data is in, and ! when a value cannot be right (for example more working days than the month has).
  - A new month starts from a copy of the last saved month.
  - Calculated automatically: the date range, leave totals for the year, DA, gross pay, deductions, net pay, student totals and the attendance total.
  - Fonts follow the docx: SolaimanLipi for Bangla, Aparajita for English values, Calibri for the dates (the IFA uses Cambria). They are used when installed on the device, or when uploaded once under Settings → Fonts. With a server the uploaded fonts are kept there (with the signatures, members only), so a phone draws and downloads the pages with the same fonts. The font files are never part of this repository.
- **IFA Report**: Monthly Compliance Report of IFA Supplementation, one month per A4 page. Type **≥ 4 tablet** for each class; **0 tablet** = enrolled − ≥ 4 tablet; 1-3 tablet is always 0. A month can be marked as vacation or nil.
- **Forwarding**: U.C. forwarding letter for the Mid-Day Meal; Ref No. and date are saved per month.
- **Settings**: school and letter text, signatures and stamp, fonts, backup, server and account.

**On a phone as an app (PWA):** open the https site in Chrome → menu ⋮ → **Add to Home screen / Install app** (iPhone: Safari → Share → **Add to Home Screen**). MID then opens from its own icon without the address bar. A sign-in is kept until **Log out** is pressed, so it is needed only once per phone.

One month bar at the top selects the month for every tab. **Whole month PDF** puts the Return (A3), IFA and Forwarding (A4) of the month into one PDF. On a phone, the **Form | Preview** switch shows the form or the pages. The moon button switches dark mode (the paper pages stay white).

The paper pages (Return, IFA, Forwarding) follow the original documents exactly; the app around them does not change them.

## Data: without or with a server

**Without a server** (`js/config.js` empty, the default): data is kept only in this browser. Use Settings → Backup to keep a copy.

**With a server** (Supabase): sign-in, the same data on every device, live updates, and a client who can only view until the admin switches **Client editing** on. The database itself enforces this (`supabase/setup.sql`):

| | admin | client |
|---|---|---|
| see all documents | yes | yes |
| change data | yes | only while Client editing is on |
| change signatures/stamp | yes | never |
| switch client editing | yes | no |
| see the change history | yes | no |

### Setting up the server (Supabase)

1. Create a free account at supabase.com and a **New project** (region: Mumbai). Keep the database password safe.
2. **SQL Editor → New query**: paste all of `supabase/setup.sql` and **Run**.
3. **Authentication → Users → Add user**: create yourself and the client with email and password (tick "Auto confirm user").
4. **SQL Editor**: put the two emails into `supabase/members.sql` and **Run**. It ends by listing both people with their role (admin / client).
5. **Authentication → Sign In / Providers → Email**: turn off "Allow new users to sign up", so nobody else can create an account.
6. **Project Settings → API**: put the **Project URL** and the **anon public** key into `js/config.js`. **Never put the `service_role` key anywhere.**
7. Open the site and sign in as admin. If the server is empty it asks whether to upload this browser's earlier data — answer yes. Then upload the signatures and stamp under Settings → Signature & stamp.

On Supabase's free plan a project pauses after a week without any use; it can be restarted from the dashboard.

### Phone notifications

The client presses the **bell** in the top bar once on their phone (Android: in Chrome or the installed app; iPhone: only in the installed app, iOS 16.4 or later) and allows notifications. When the documents are ready, the admin presses **Notify client** on the Dashboard; the client's phone shows "Monthly documents are ready", and a tap opens MID on that month. Pressing the bell again, or Log out, stops them on that device.

Setting it up once in Supabase:

1. **SQL Editor → New query**: paste all of `supabase/push.sql` and **Run**.
2. **Edge Functions → Deploy a new function → Via Editor**: name it `mid-push`, replace the sample code with all of `supabase/functions/mid-push/index.ts`, and **Deploy**.
3. **Edge Functions → Secrets** (or Project Settings → Edge Functions): add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` with the values from the key file kept outside this repository. The public key is also `pushKey` in `js/config.js`; **the private key goes only into this secret**, never into the website or the repository.

The function sends only when the admin asks, and only to the other members' devices. `SUPABASE_URL` and the service key it needs are given to it by Supabase itself.

## Signatures and stamp

They are never part of the website or this repository (`js/signs.js` and `items/` are in `.gitignore`). Upload them under Settings → Signature & stamp: without a server they stay in that browser; with a server they are stored there and only signed-in members can read them. An uploaded SVG is cropped to its ink, and signatures are recoloured #001CAB. Backup files contain the signatures: keep them private.

## Files

```
index.html          page structure (top bar, tabs, forms, dialogs)
css/base.css        look of the app, dark mode, phone layout
css/forwarding.css  forwarding letter page
css/ifa.css         IFA page
css/return.css      Monthly Return (A3) and its fonts
css/print.css       print / page sizes
js/config.js        server address (empty = no server)
js/data.js          constants and IFA data from the booklet
js/core.js          storage, the month bar, tabs, save status, read-only mode
js/pdf.js           PDF download (one page, one document, or the whole month)
js/forwarding.js    Forwarding tab
js/ifa.js           IFA tab
js/return.js        Monthly Return tab (steps and checks)
js/dashboard.js     Dashboard tab
js/settings.js      Settings tab, signature/stamp upload
js/fonts.js         SolaimanLipi / Aparajita upload
js/backup.js        Backup / Restore
js/cloud.js         server: sign-in, saving, live updates, client editing, notifications
js/main.js          start-up
supabase/setup.sql  database tables and rules (run once in Supabase)
supabase/members.sql who may sign in, and as admin or client
supabase/push.sql   phone notifications: the devices that turned them on
supabase/functions/mid-push  sends a notification (Supabase Edge Function)
sw.js               app (PWA) and notifications
```
