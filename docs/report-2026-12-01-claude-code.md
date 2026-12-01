# Front-end report, 1 Dec 2026 (Claude Code, local)

Branch `feature/supabase` (from `main` at `f5f698d`). Everything below is committed and pushed. The database password is in `.env` on Aditya's laptop only (git-ignored).

## Blocking: the database has no demo data

Checked read-only on 1 Dec 2026, about 10:00 UTC:

| Table or action | State |
|---|---|
| `profiles`, `profile_contacts`, `flats`, `memberships`, `committee_posts` | 0 rows |
| `bills`, `dues`, `payments`, `ledger_entries`, `month_summaries` | 0 rows |
| `handovers`, `elections`, `audit_log` | 0 rows |
| `demo_reset()` | does not exist (spec section 7 lists it) |
| Migration history | `01_core_schema`, `02_actions` only |

Because of this, every test number signs in as an unknown person. **Needed from the cloud session** (details in `docs/requests-for-cloud.md`):

1. Load the section 5 scenario and add `demo_reset()`.
2. Link the two accounts that signed in before the data existed, or delete them so they sign up again, and close their pending `access_requests`:
   - `919000000002` (K. Murthy), auth user created 09:54:52 UTC
   - `919000000009` (Kavya Menon), auth user created 09:54:32 UTC

   `private.on_auth_user()` runs only when the auth user is created, so loading the data later won't link them. `demo_reset()` should also link existing auth users by phone.
3. Optional, not blocking the pitch: a newly elected owner who is not on the committee can't read `memberships`, so they can't pick who was elected in `record_election`. Suggestion: an action that returns active owners' names, flats and profile ids, with no phone numbers.

## Done in the Supabase dashboard

Authentication, Phone provider turned on: Twilio with placeholder values, the 13 test numbers with code `123456`, test codes valid until 31 Jan 2027. `/auth/v1/settings` now shows `external.phone: true`. Before this, sign-in failed with "Unsupported phone provider".

## Front end built

- `js/config.js`: project URL and publishable key only.
- `js/vendor/`: supabase-js 2.119.1 (UMD) and qrcode-generator 2.0.4 (MIT), no CDN.
- `js/backend.js`: online `MS.sel` / `MS.act`.
  - Sign-in: phone sign-in, then `my_context()` decides the role and home screen.
  - Roles added: `committee` (member or vice president) and `accountant`.
  - Reads go through the read rules and are copied into `MS.db`, so existing screens keep working.
  - Writes go only through `rpc` actions; no table writes.
  - Bill approve and hold call `decide_bill`, and the success message waits for the database.
- `js/store.js` is untouched and is the offline mode: `?offline=1`, a switch in More, and a "Use the offline demo" link on the sign-in card. `?online=1` switches back.
- `js/views-backend.js`: the 8 screens of spec section 8. Aditya approved them from screenshots:
  1. Phone sign-in
  2. Handover tracker (`#handover-{id}`)
  3. Code shown once and code entry
  4. Start handover, or record the election first
  5. MySociety team desk (`#team`)
  6. UPI pay sheet: QR code on a laptop, "Open UPI app" on a phone
  7. Collections (`#collections`)
  8. Log check (`#log`)
- Money page ledger reads `ledger_entries`. Flat statement reads `dues` and `payments`. The bell reads `notifications`.
- Handover steps waiting on the person show on Today (committee) and on the owner home.
- `css/backend.css`: layout only, from tokens. The one exception is a white square behind the QR code, so it scans in dark mode.
- `index.html` loads every new file, so a one-page bundle built from it picks them all up.

## Bugs found and fixed

- The handover tracker crashed whenever a handover wasn't complete: it formatted an empty `completed_at`.
- The log screen's wording for `mysociety.requested`, `mysociety.rejected` and `ledger.reversed` didn't match what `log_event` writes. All 19 log action names are now mapped.

## Not done yet

- **Step 4 tests: none run.** Each needs the demo data:
  - Sunita approves, then both codes
  - Kavya's handover with an objection, then MySociety's ask and approve
  - 5 wrong codes, then a new code
  - Meera's UPI payment and UTR, then Lakshmi's CSV import (E-108 matches, D-101 amount differs)
  - log check
  - Meera's privacy limits
  - offline mode with Wi-Fi off
- **`supabase/migrations/` is empty.** Aditya's current network blocks outgoing Postgres ports 5432 and 6543, and the direct database host is IPv6-only, so `supabase migration fetch` couldn't connect. It needs another network, or a copy taken through the Supabase connector.
- **Assumption to confirm:** the front end reads `bills.detail` with the same keys as the seed (`hist`, `lines`, `tax`, `flag`, `scan`). Missing keys fall back to safe defaults.

## Notes

- `decide_bill` writes `demo = true` on every decision and ledger entry. Is that intended (for `demo_reset`) or a leftover?
- The database password was shared in a chat. Reset it after the pitch.
