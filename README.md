# MySociety demo (web and mobile, one codebase)

A clickable demo for the 2 January 2027 pitch. All data is fictional. Online it uses a Supabase backend (phone sign-in, committee handovers with votes, paying dues by UPI or bank transfer, works from a reported problem to the paid repair, the accounts team's e-office, the tamper-evident society log). Offline it runs entirely in the browser.

## Run it
- **On your laptop:** in this folder run `python -m http.server 8765 --bind 127.0.0.1`, then open http://localhost:8765. Fingerprint confirmation (handing over a committee post) works only at `localhost` (the address set in Supabase, Authentication, Passkeys). The bind stops other devices on the Wi-Fi reading the folder (it holds `.env`).
- **Sign in:** tap a number under Demo people, then enter the code `123456`. These are test numbers: no SMS is sent, and they stop working on 31 January 2027. Each phone or browser keeps its own sign-in.
- **Share as a temporary website:** `powershell -ExecutionPolicy Bypass -File scripts\share.ps1` prints an https link that works on any phone or laptop while the window stays open. It needs cloudflared (`winget install --id Cloudflare.cloudflared --exact`); some Wi-Fi networks block it, and a phone hotspot works. It shares only the app's files, never `.env` or the docs. After a new commit, add `-Refresh` to update the running link without changing its address.
- **Offline:** "Use the offline demo" on the sign-in card, or add `?offline=1`. Offline state (holds, votes, uploads, new societies) is saved in the browser; use **More, Reset demo data** before the pitch.
- **Online demo story** (step 0 election, handover votes, paying by UPI or bank transfer, the accountant's import): `docs/backend-v1.md`, section 5. Test results: `docs/test-results-2026-12-03.md`.
- **Works walkthrough** ("Solve a problem"): sign in as Sunita Pai (committee, owns D-101), open **Works**, press **Start the walkthrough**. It follows a burst STP pipe from the report to the paid repair on the real screens, with sample answers filled in; a card on each step says who acts and what the app does by itself. Demo society only.
- **E-office** (accountant and treasurer): type or speak in English, Hindi or Kannada. Understanding runs on the presenting laptop with [Ollama](https://ollama.com): `winget install Ollama.Ollama`, then `ollama pull qwen2.5:3b`. Without it (or on a shared link) simple phrase rules take over. Change the model in `js/config.js` with `llm: { model: '...' }`.
- **Several people at once:** each port keeps its own sign-in. `.claude/launch.json` starts 8765, 8766 and 8767, all bound to 127.0.0.1.
- Never commit `.env` (database password and tokens). Only the publishable key belongs in `js/config.js`.

## Folder structure
```
mysociety/
  index.html               shell, fonts, script order
  css/
    tokens.css             ALL design knobs: colours, type, spacing, radius, motion, large-text mode
    components.css         shell (sidebar, tabs, top bar), buttons, chips, meters, forms, sheet, toast
    screens.css            sign-in, home band, money rows, poll, bills, scanned bill, chat, console
  js/
    i18n.js                English, Kannada and Hindi strings for owner screens
    seed.js                fictional data for two societies (edit flat count, rate, area here)
    store.js               state, selectors (MS.sel) and actions (MS.act): the backend seam
    ui.js                  formatting (Indian rupees, lakh), icons, crest, sheet, toast, CSV reader
    media.js               photos: resize on device, store in the browser, fade-in, drawn elevation fallback
    assistant.js           rule-based assistant: answers from records, always with sources
    views-owner.js         home, money, statement, proposals, meetings, documents, notices, account
    views-committee.js     today, bills, bill detail, decision log, approvals, uploads, console, CSV import
    views-society.js       sign-in, societies, join, register wizard, verification, more, demo tour
    app.js                 navigation by role, hash router, every click and form
    backend.js             online mode: Supabase sign-in, reads, actions
    views-backend.js       online screens: handovers, paying, collections, desk, log check
    views-works.js         works: report, votes, sealed quotes, vendor link page, progress
    story.js               the "Solve a problem" walkthrough (STP pipe burst)
    eoffice.js             e-office: words to one action, answered or prepared for the treasurer
```

## Knobs you are most likely to tweak
- Colours, fonts, spacing, radius and motion timing: `css/tokens.css` (marked `KNOB`).
- Society facts (flat count 460 vs about 250, area, rate, quorum): `js/seed.js`, or in the app as President or Secretary under **Society details, Change key figures**.
- Translations: `js/i18n.js`. Kannada and Hindi are first drafts; get a native speaker to review.

## Photos
- Committee (President or Secretary): Society details, Photos, Add a photo. The first photo becomes the cover on every owner's home screen.
- President: add site photos to a proposal. Secretary: a photo on a notice. Office: a photo of the bill when uploading it.
- Every photo asks what it shows (alt text for screen readers).
- Until a society has a photo, the app draws its wings as an elevation (`U.elevation` in media.js).
- To bake photos into the demo: put them in `img/` and set `photos: { cover: { src: 'img/cover.jpg', alt: '...' }, gallery: [...] }` in `seed.js`.
- Photos uploaded in the app stay in that browser only. Upload them on the laptop you present from, or bake them in.

## The offline demo story (Demo tour button)
1. Sign in with DigiLocker (mock; demo PAN `DEMOP1234D`, code `123456`).
2. Treasurer's bill queue: pest control at double the usual amount, flagged with the reason.
3. Bill detail: comparison and scanned bill, Hold with a reason. The decision is recorded.
4. Owner home: October spending by category, with the held bill; every figure opens its bills.
5. Proposal: Wing B CCTV, reason, data and quotations; the poll shows flats voted and flats needed.
Extras: meeting console (grouped questions), owner approvals (claim vs register), register a new society, CSV member import.

## For the backend (Neer)
Screens only read through `MS.sel.*` and write through `MS.act.*`: `js/store.js` offline, `js/backend.js` online (Supabase). The database spec is `docs/backend-v1.md`; every change is a migration in `supabase/migrations/`, noted in `docs/requests-for-cloud.md`.
Money figures are worked out in code from the data, never written by the assistant. Typed text is escaped before display; notices also drop links and markup.

## Not in this demo
A payment gateway (residents pay the society's own UPI ID or bank account, and the accountant matches the reference), binding votes other than the works votes (repair or replace, and the vendor), real SMS or DigiLocker, our own video, gate or facility features, WhatsApp messages. Offline mode doesn't keep uploaded files.
