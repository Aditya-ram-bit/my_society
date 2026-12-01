# MySociety demo

Clickable demo of MySociety (housing-society governance app) for the 2 January 2027 pitch. Plain HTML, CSS and JavaScript, no build step. All data is fictional.

## Two Claude sessions share this repo
- Claude Code (local, on Aditya's laptop) and Claude on claude.ai (cloud) both work here.
- Always `git pull` before starting and push when a piece of work is done, so the other side sees it.
- Work on different files at the same time where possible. If both touched a file, resolve the merge by hand; never force-push.
- The cloud session republishes the live demo (a claude.ai artifact) from this repo after changes.

## Run it
`python -m http.server 8765` in the repo folder, then open http://localhost:8765. Demo state lives in the browser; use More, Reset demo data.

## Where things are
- `css/tokens.css`: every colour, font, size, radius and motion knob. Change the look here first.
- `css/components.css`, `css/screens.css`, `css/patterns.css`: shell, components, screens; `patterns.css` holds the Stitch-style layer and loads last.
- `js/seed.js`: fictional demo data (societies, bills, proposals, meetings, photos with credits). Bump `version` when the data shape changes.
- `js/store.js`: selectors (`MS.sel`) and actions (`MS.act`). The backend seam: replace these with API calls.
- `js/views-*.js`: screens. `js/app.js`: navigation by role, router, clicks and forms. `js/i18n.js`: English, Kannada, Hindi strings (Kannada and Hindi need native review).
- `fonts/` and `css/fonts.css`: bundled Tiro (headings) and Hind / Hind Mysuru (body) under the SIL Open Font License. No Google Fonts call.
- `img/`: Unsplash photos, resized to at most 1600 px. A photo shows only when it is listed in `img/manifest.js`.

## Rules from the brief
- Every number on screen links to its source.
- The assistant prepares and flags; a person approves. No button lets it act alone.
- Not in version 1: payments, binding votes, own video calling, gate and visitor features, facility management.
- Never commit real resident data (phone numbers, Aadhaar, PAN, addresses).
