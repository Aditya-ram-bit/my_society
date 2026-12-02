# Step 4 test results, live database, through the screens (Claude Code, 1–2 Dec 2026)

Every test ran in the real app against `tjmgdptsiqpuqwwncklt`, each person signed in with their test number in their own browser tab (Aditya typed the sign-in codes). Branch `feature/supabase`.

**The database refused nothing it should allow, and allowed nothing it should refuse.** Every refusal message read correctly on screen.

| # | Test | Result |
|---|---|---|
| 1 | Sunita approves the President handover from her Today list | Pass. 5 of 5, "Waiting for codes", both codes issued |
| 2 | Murthy reveals his code once, enters one wrong code, then the right one | Pass. "That code is not right. 4 tries left.", then "Confirmed. Waiting for the other person's code." |
| 3 | Rohan reveals and enters his code (typed with a space) | Pass. New message shown as sent: "Handover complete. Rohan Mehta is now President." |
| 4 | Rohan becomes President; Murthy loses committee access | Pass. `committee_posts`: Murthy inactive, term ended 1 Dec; Rohan active. Murthy's app role is owner; he reads 0 bank lines, only his own dues; holding a bill is refused: "Only the treasurer can approve or hold bills." His bell: "Your handover is complete" |
| 5 | Kavya (B-702) starts the Secretary handover | Pass. Approvers: Anita, Rohan, Narayan, Sunita, Vivek (Murthy correctly not asked) |
| 6 | Sunita objects (empty reason refused by the screen) | Pass. "With MySociety", reason shown |
| 7 | Priya asks to resolve; her own approval refused | Pass. Screen hides Approve; direct call refused: "A second MySociety team member must approve this." |
| 8 | Arjun approves | Pass. "Done. The committee has been told." Codes issued |
| 9 | Kavya enters 5 wrong codes | Pass. 4, 3, 2, "1 try left", then "Your code is locked after 5 wrong tries." The correct old code is then refused: "You have no working code." |
| 10 | Priya asks for a new code, Arjun approves, Kavya uses it | Pass. Bell: "MySociety sent you a new handover code"; new code accepted |
| 11 | Collections headline before import | Pass. "₹21,488 matched, ₹15,300 waiting for the bank, 456 flats not yet paid." |
| 12 | Lakshmi imports `demo/bank-statement-dec-2026.csv` | Pass. 4 imported; E-108 matched; D-101 flagged "Bank shows ₹8,500" |
| 13 | Matching D-101 anyway | Refused, correctly: "The amounts differ: ₹8,550 paid, ₹8,500 in the bank. Reject it or ask the resident." |
| 14 | Importing the same file again | Pass. "0 imported, 4 already there" |
| 15 | Meera pays B-304: pay sheet | Pass. Ref MS7E0CD3B624, ₹11,700 to `veraciousvanivillas@demo`, QR on laptop, @demo note |
| 16 | Meera enters E-108's UTR | Refused, correctly: "This UTR is already recorded against another payment." |
| 17 | Meera enters a short UTR | Screen stops it; sent directly, refused: "The UTR is the 12-digit number in your UPI app's payment details." |
| 18 | Meera enters a valid UTR (with spaces) | Pass. "Paid. Waiting for the bank match." |
| 19 | Meera's privacy (read-only queries as Meera) | Pass. Sees 1 payment and 1 due (both B-304), 1 phone number (her own), 0 bank lines, 0 access requests, nothing from the code tables |
| 20 | Log check as Meera | Pass. "Society log: 41 entries, unbroken." Every entry in plain words |
| 21 | Offline mode (`?offline=1`) | Pass. Demo sign-in, owner home and Money work; 0 requests to Supabase |

## Not tested here

- **Scanning the QR with a real UPI app.** It encodes `upi://pay?pa=veraciousvanivillas@demo&…`; a phone should reject it. Aditya to check on his phone.
- **Wi-Fi switched off.** Offline mode makes no network calls, but the real test needs the laptop's Wi-Fi off. Aditya to check.
- Hegde's code (the Secretary handover now waits only for him), rejecting D-101, and reversing a ledger entry: not in the step 4 list.
- Writes straight to tables as Meera: not run, the tool's safety check stopped it. The database side's own 43 checks cover this.

## Front-end fixes made during testing (all pushed)

- After any action the app re-reads `my_context()`, and a tab re-reads it when it comes back into view, so a completed handover shows on both people's open screens.
- A fresh sign-in opens on the person's most responsible role.
- `society_owners()` now feeds "Record the election".
- The tracker no longer shows a double full stop after the objection reason.
- The log reads "1 try left", "The code is now locked", and MySociety requests in plain verbs.

## State of the live demo after these tests

The scenario has moved on: the President handover is complete, the Secretary handover waits for Hegde's code, E-108 is matched, Meera's B-304 payment waits for the bank, and the demo statement is imported. **Run `demo_reset()` (as Priya or Arjun: More, Rebuild the demo scenario) before the next rehearsal.**

## Before the pitch

- Hard refresh (Ctrl+Shift+R) on the presenting laptop: the browser kept old script files during testing until forced to reload.
- Reset the database password (it was shared in chat).
- Migrations: add `SUPABASE_ACCESS_TOKEN` to `.env`, then run `scripts\pull-migrations.ps1`; it writes `supabase/migrations/` over HTTPS and checks each file against the database.

## One-step handover with a fingerprint (later on 2 Dec 2026)

Through the app at `http://localhost:8765`, with Windows Hello:
- K. Murthy pressed **Hand over to Rohan Mehta**. The first try was refused by Supabase ("MFA enroll is disabled for WebAuthn"), so the check moved to passkeys (migration 09). On the second try Windows Hello asked twice (set up, then confirm) and the handover completed.
- Rohan Mehta became President (post from the handover), and Murthy's President post closed.
- The log reads "K. Murthy set up a fingerprint or screen lock (Windows Hello)", then "K. Murthy handed over the President post, confirmed by fingerprint. Rohan Mehta now holds the post." The chain is unbroken at 64 entries.
- Signed in as Rohan, the notification "President handover is complete" opens the handover page, which says who handed over and how.
- The Handovers tab still shows, correctly: Kavya's Secretary post from the same election isn't handed over yet.

In the database, as each person, inside transactions that were rolled back:
- No fingerprint: refused.
- A fingerprint from 10 minutes ago: refused.
- Rohan trying to hand over Murthy's post: refused.
- A fresh fingerprint: would complete.

Not tested through the screens yet: the payment page opened from a notification. (The desk and Kavya's start are covered below.)

Fixed: the log line "entered the UTR for ." now says "for a UPI payment" when the amount isn't recorded.

State now: the President handover is complete. Run Rebuild the demo scenario (as Priya or Arjun) before the next rehearsal; Murthy's Windows Hello passkey stays, so next time it asks only once.

## MySociety desk (later on 2 Dec 2026)

Through the app, with Kavya, Priya and Arjun signed in at localhost and 127.0.0.1:
- **Kavya starts the Secretary handover.** The deadline came from the society's setting (7 days), and all 5 committee members were asked to approve.
- **Cancel (run by Aditya).** Priya asked to cancel; Arjun approved; the handover was cancelled. The committee was told with the reason.
- **Settings.**
  - Priya asked for 10 days to approve.
  - The form stopped a too-short reason and 45 days.
  - Priya saw "A second team member must approve this." with no Approve button.
  - A second settings request while one waited was refused.
  - Arjun approved. The desk shows "Approvals within 10 days".
  - The committee (6 people) was told, with a link to the log.
  - The log reads "MySociety changed the handover settings from 7 days … to 10 days … Asked by Priya Nair, approved by Arjun Sen", with the reason.
  - The chain is unbroken at 70 entries.

In the database, as each person, inside transactions that were rolled back (11 checks, all passed):
- **Hand over for the outgoing member.** Approving your own request is refused, and so is a duplicate request. Arjun's approval makes Kavya Secretary, recorded as "by two MySociety team members".
- **Resolve.** It makes an escalated handover ready to hand over.
- **Cancel.** It needs both people, and turning a request down needs a real note.
- **Refused:** Rohan (not on the team), a reason that's too short, handing over while escalated, and 45 days.

Fixed from what this found:
- **Migration 10.** When MySociety acts on a handover, the incoming person is told too; Kavya wasn't, because she isn't on the committee yet. The team's alert now reads "Cancel a handover: …" instead of "cancel handover: …".
- **The log's MySociety lines** now show the reason.
- **The first screen** could show the offline sign-in card when nobody was signed in. It now waits for every script to load.

State now: settings for Veracious Vanivillas are 10 days and 0 hours, and Kavya's Secretary handover is open at 0 of 5. Rebuild the demo scenario puts the settings back to 7 days and 0 hours.

## Check the person before handing over (later on 2 Dec 2026)

Pressing Hand over now opens "Is this the right person?" first (migration 11). Tested through the app as K. Murthy at localhost:8765:
- **Yes, hand over.** The pop-up showed Rohan Mehta: C-1102, owner since 1 Nov 2019, certificate 0518, mobile ending 0008, signed up, no post now, elected President, result recorded by Rohan on 2 Dec. Aditya pressed Yes and confirmed with Windows Hello. Rohan became President; the log is unbroken.
- **No, change the person** (after rebuilding the demo):
  - The owner list showed 7 owners, leaving out Murthy and Rohan. Searching "b-70" left only Kavya Menon.
  - Picking Kavya loaded her details, with a note that she is also in the result as Secretary and that stays as it is.
  - Pressing Change with no reason was stopped before Windows Hello, with "Say why, in a few words."
  - With a reason, Aditya confirmed with Windows Hello. The handover went back to waiting for approvals: Murthy to Kavya Menon, 0 of 5, a fresh 7-day deadline.
  - The recorded result for President now names Kavya.
  - The 5 approvers, Rohan ("You are no longer the incoming President"), Kavya and the MySociety team (Priya, Arjun) were told, each with a link to the handover.
  - The log reads "K. Murthy changed who gets the President post from Rohan Mehta to Kavya Menon, confirmed by fingerprint" with the reason. The chain is unbroken at 102 entries.

In the database, as each person, inside transactions that were rolled back (12 checks, all passed):
- **Refused:** an approver looking at the details, the incoming person looking up someone else, and a tenant as the new person.
- **Also refused:** a change with no fresh fingerprint; changing to the same person or to Murthy himself; a reason that's too short; Sunita trying to make the change.
- **Allowed:** Murthy's change, which corrected the result, restarted all 5 approvals and told everyone.

Not tested: "Open the result document". The demo election has no file in storage, so it says "That document isn't in the society's files."

State now: rebuilt. The President handover is Murthy to Rohan, 4 of 5 approvals, with Sunita still to approve.
