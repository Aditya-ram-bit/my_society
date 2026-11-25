# MySociety demo (web and mobile, one codebase)

A clickable demo for the 2 January 2027 pitch. All data is fictional. It runs entirely in the browser; there is no backend.

## Run it
Open `index.html` from a local server (for example `python3 -m http.server`), or open the published artifact link.
Demo state (holds, votes, uploads, new societies) is saved in the browser. Use **More, Reset demo data** before the pitch.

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

## The demo story (Demo tour button)
1. Sign in with DigiLocker (mock; demo PAN `DEMOP1234D`, code `123456`).
2. Treasurer's bill queue: pest control at double the usual amount, flagged with the reason.
3. Bill detail: comparison and scanned bill, Hold with a reason. The decision is recorded.
4. Owner home: October spending by category, with the held bill; every figure opens its bills.
5. Proposal: Wing B CCTV, reason, data and quotations; the poll shows flats voted and flats needed.
Extras: meeting console (grouped questions), owner approvals (claim vs register), register a new society, CSV member import.

## For the backend (Neer)
Screens only read through `MS.sel.*` and write through `MS.act.*` in `store.js`. Replace those with API calls and the screens stay the same.
Money figures are worked out in code from the data, never written by the assistant. Typed text is escaped before display; notices also drop links and markup.

## Not in this demo
Payments, binding votes, real OTP or DigiLocker, our own video, gate or facility features, file storage (uploaded files are not kept), WhatsApp messages.
