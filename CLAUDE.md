# MySociety demo

Clickable demo of MySociety (housing-society governance app) for the 2 January 2027 pitch. Plain HTML, CSS and JavaScript, no build step. All data is fictional.

## Two Claude sessions share this repo
- Claude Code (local, on Aditya's laptop) and Claude on claude.ai (cloud) both work here.
- Always `git pull` before starting and push when a piece of work is done, so the other side sees it.
- Work on different files at the same time where possible. If both touched a file, resolve the merge by hand; never force-push.
- The cloud session republishes the live demo (a claude.ai artifact) from this repo after changes.

## Run it
`python -m http.server 8765 --bind 127.0.0.1` in the repo folder (the bind keeps other Wi-Fi devices from reading `.env`), then open http://localhost:8765. Demo state lives in the browser; use More, Reset demo data.

Share it as a temporary website (phones and laptops anywhere): `powershell -ExecutionPolicy Bypass -File scripts\share.ps1`. It copies only the committed public files (index.html, css, js, fonts, img, demo; never `.env` or docs) to a temp folder, serves them on 127.0.0.1 with `scripts/share-server.py`, and opens a Cloudflare quick tunnel (cloudflared, installed with winget on 3 Dec 2026). It prints an https `trycloudflare.com` link that works while the window stays open; each run gets a new link. After a new commit, `scripts\share.ps1 -Refresh` updates the running link's files without changing its address. After several runs in a short time (a crash, restarts) Cloudflare refuses new links for a while (status 429): `scripts\cloudflare-retry.ps1` retries every 90 seconds against the running server without stopping it. Stand-in while waiting (3 Dec 2026): `ssh -R 80:127.0.0.1:8780 nokey@localhost.run` gives a random `*.lhr.life` https link for the same server (free tier, slowed when busy). Never share the repo folder itself with `http.server`: it would serve `.env`. Fingerprints work only at the hosts in `MS.CONFIG.passkeyHosts`, which must match the site ID in Supabase, Authentication, Passkeys. Both are `localhost` (origins `http://localhost:8765` to `8768`; moved back from a share link on 3 Dec 2026 after a laptop crash). A share link gets a new address on every run, so fingerprints there need both changed to that address. Anywhere else the app says where fingerprints work.

## Where things are
- `css/tokens.css`: every colour, font, size, radius and motion knob. Change the look here first.
- `css/components.css`, `css/screens.css`, `css/patterns.css`: shell, components, screens; `patterns.css` holds the Stitch-style layer and loads last.
- `js/seed.js`: fictional demo data (societies, bills, proposals, meetings, photos with credits). Bump `version` when the data shape changes.
- `js/store.js`: selectors (`MS.sel`) and actions (`MS.act`). The backend seam: replace these with API calls.
- `js/views-*.js`: screens. `js/app.js`: navigation by role, router, clicks and forms. `js/i18n.js`: English, Kannada, Hindi strings (Kannada and Hindi need native review).
- `fonts/` and `css/fonts.css`: bundled Tiro (headings) and Hind / Hind Mysuru (body) under the SIL Open Font License. No Google Fonts call.
- `img/`: Unsplash photos, resized to at most 1600 px. A photo shows only when it is listed in `img/manifest.js`.

## Backend (Supabase)
- Project `mysociety-demo` (ref tjmgdptsiqpuqwwncklt, Mumbai). Full spec: `docs/backend-v1.md`.
- The schema lives in the database. Pull it into `supabase/migrations/` with the Supabase CLI; don't hand-edit tables in the dashboard.
- The browser reads through row-level rules and writes only by calling database actions (`supabase.rpc`). Never add insert, update or delete rules to tables; add an action.
- Only the publishable key goes in the browser (`js/config.js`). Never commit the service-role key or the database password; keep them in `.env` (git-ignored).
- `js/store.js` stays as the offline mode, so the pitch works without internet.
- Front-end wiring (branch `feature/supabase`): `js/config.js` (URL and publishable key), `js/vendor/` (supabase-js 2.119.1 UMD, qrcode-generator 2.0.4), `js/backend.js` (online `MS.sel` / `MS.act`; copies readable rows into `MS.db`), `js/views-backend.js` (phone sign-in and the 8 screens of spec section 8), `css/backend.css` (layout only).
- Mode: online by default when the library and config load. `?offline=1` or More, Demo controls, switches to offline and sticks in this browser; `?online=1` switches back.
- The Supabase CLI is not on npm for this setup; it lives at `%LOCALAPPDATA%\supabase-cli\supabase.exe`. `supabase db pull` needs Docker, so pull with `supabase migration fetch --remote`.
- Database changes are recorded for the cloud session in `docs/requests-for-cloud.md`.
- Publishing the demo as one page (claude.ai artifact): `index.html` lists every file in load order, including `js/config.js`, `js/vendor/*`, `js/backend.js`, `js/views-backend.js` and `css/backend.css`, so a bundler that inlines what `index.html` references picks them all up. Online mode calls `https://tjmgdptsiqpuqwwncklt.supabase.co` from the browser; if the page host blocks that, sign-in fails with the network error shown on the card, and "Use the offline demo" on the sign-in card switches to `store.js`.
- The network Aditya's laptop was on (1 Dec 2026) blocks outgoing Postgres ports (5432, 6543), so the CLI couldn't reach the database from there. `scripts/pull-migrations.ps1` pulls `supabase/migrations/` over HTTPS instead (needs `SUPABASE_ACCESS_TOKEN` in `.env`).
- Testing several people at once: each browser origin keeps its own sign-in, so serve the app on more than one port and use both `localhost` and `127.0.0.1` (four ports give eight people). Test results: `docs/test-results-2026-12-02.md` and `docs/test-results-2026-12-03.md`.
- Split of work (changed 2 Dec 2026): Aditya asked Claude Code to build the database side too (migrations 07 to 15 are Claude Code's). Apply changes as migrations, save each one in `supabase/migrations/` exactly as applied, and note it in `docs/requests-for-cloud.md` so the cloud session knows.
- Handover flow (3 Dec 2026): step 0, a sitting committee member records the election; the result recorded last is the one in force, whatever its date (migration 15), and a handover can start only from it (Handovers: committee members always see it, second in the menu and the phone tabs; everyone else only while posts are changing hands, and a phone's displaced tab is listed on More); the outgoing holder presses Start handover on the same page; every other committee member votes Approve or Reject with a reason. A rejection or a missed deadline closes the round as Not approved and sends it back to the outgoing holder (new round, or change the person); MySociety is told. All approved: the outgoing holder sees the result pop-up, checks the person and confirms with a fingerprint. In the demo society MySociety can enter the votes of members who haven't signed up (`demo_fill_votes`).
- Handover: no codes. Once every approval is in, the outgoing holder presses Hand over and confirms with a fingerprint (a Supabase passkey); the database checks the signed token for a passkey sign-in in the last 5 minutes. Passkeys work only at the one site ID in Authentication, Passkeys (`localhost`, ports 8765 to 8768), never on 127.0.0.1 or a 192.168 address. Changing it means everyone sets up their fingerprint again; the first hand-over on a new device or address does that before confirming.
- Pressing Hand over first opens a check-the-person pop-up (`handover_person`). If it's the wrong person, the outgoing holder changes it there (`correct_handover_recipient`, also by fingerprint); that corrects the election result and restarts the approvals.

## Rules from the brief
- Every number on screen links to its source.
- The assistant prepares and flags; a person approves. No button lets it act alone.
- Not in version 1: binding votes, own video calling, gate and visitor features, facility management.
- UPI is in version 1 (decided 1 Dec 2026): residents pay the society's own UPI ID, the app records the UTR, the accountant matches it to the bank statement. Money never passes through MySociety. No payment gateway yet.
- Bank transfer too (3 Dec 2026): Pay first asks UPI or Bank transfer. Bank transfer shows the society's account (name, number, IFSC, remarks reference) with Copy buttons; the resident enters the NEFT, IMPS or RTGS reference, matched like a UTR. The account lives in `society_bank_accounts`, readable only through `start_payment`.
- Never commit real resident data (phone numbers, Aadhaar, PAN, addresses).
