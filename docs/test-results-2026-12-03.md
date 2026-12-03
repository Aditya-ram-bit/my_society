# Test results: handover votes from step 0, and paying by UPI or bank transfer (Claude Code, 3 Dec 2026)

Live database `tjmgdptsiqpuqwwncklt`, branch `feature/supabase`, migrations 12 and 13. `demo_reset()` was run first, so the scenario started at step 0 (no election recorded).

## In the database, as each person (rolled back)

Each check ran inside one transaction, signed in as the person through the sign-in token, then rolled back.

| # | Check | Result |
|---|---|---|
| 1 | Murthy's plan before an election | Pass. `can_record` true, no election |
| 2 | Murthy records the election (Rohan President, Kavya Secretary) | Pass. Plan shows President and Secretary changing; Murthy may start President only |
| 3 | Murthy tries to start the Secretary handover | Refused, correctly: only the outgoing holder starts it |
| 4 | Kavya's plan | Pass. She may start Secretary, because R. Hegde isn't on the app |
| 5 | Rohan tries to vote | Refused, correctly: he is in the handover |
| 6 | Sunita rejects with "no" | Refused, correctly: a reason of 8+ characters is needed |
| 7 | Murthy calls the demo vote filler | Refused, correctly: MySociety team only |
| 8 | Narayan approves, Sunita rejects, Priya fills the rest | Pass. Status `rejected`, round 1, `last_round` lists who approved and Sunita's reason; Murthy may restart or change the person |
| 9 | Murthy presses Hand over while rejected | Refused, correctly, with a message saying it wasn't approved |
| 10 | Round 2, everyone approves | Pass. `ready`, note shown, Murthy may hand over |
| 11 | Hand over with a fresh fingerprint | Pass. Rohan is President, Murthy's post closed, log unbroken |
| 12 | Pay: start by UPI, then by bank transfer | Pass. Bank details come back only for the payer's own due |
| 13 | Pay: a NEFT reference sent as UPI, short and badly formed references | Refused, correctly, each with its own message |
| 14 | Import with NEFT and IMPS lines | Pass. 3 matched; each ledger memo names how it was paid |
| 15 | Members read `society_bank_accounts` directly | Refused, correctly: no rows |

## Through the screens

K. Murthy signed in at `localhost:8765`, Priya Nair (MySociety team) at `127.0.0.1:8765`. Narayan's and Sunita's votes were cast through `decide_handover` as them, because neither was signed in on this laptop.

| # | Test | Result |
|---|---|---|
| 16 | Murthy, Handovers, Record the election result: date 30 Nov, "Use the sample result (demo)", President Rohan, Secretary Kavya | Pass. "Election recorded. Now start the handover for each post that changes." The page lists President (Murthy starts) and Secretary ("R. Hegde isn't on the app, so Kavya Menon starts it"), and the posts staying the same |
| 17 | Murthy presses Start handover | Pass. "Started. Every other committee member has been asked to vote." 0 of 5, deadline 10 Dec |
| 18 | Narayan approves, Sunita rejects with a reason | Pass. Priya's view shows the demo-votes panel and 1 of 5 approved, 1 rejected, with Sunita's reason |
| 19 | Priya presses "They approve" | Pass. "3 demo votes entered. Every vote is in, but not all approved, so it goes back to the outgoing member to fix." Status "Not approved", round 1 |
| 20 | Murthy's home | Pass. "What needs you": "Your President handover was not approved" |
| 21 | Murthy, Handover: see the result | Pass. Pop-up "Not approved" with Sunita's reason, who approved, "Start a new round" and "Change the person" |
| 22 | Murthy starts round 2 with a note | Pass. "Round 2 started." The note shows above the votes |
| 23 | Narayan and Sunita approve, Priya presses "They approve" | Pass. "Every vote is in and all approved." Status "Approved, to hand over" |
| 24 | Murthy, Handover: see the result | Pass. Pop-up "All 5 approved" with each name, then Continue |
| 25 | Continue | Pass. "Is this the right person?" with Rohan Mehta's flat, share certificate, mobile ending 0008 and the recorded result |
| 26 | Yes, hand over (fingerprint) | Left for Aditya: the fingerprint is his to give |
| 27 | Murthy's flat statement | Pass. "Receipt R-26-00071, 3 Dec 2026, by NEFT." |
| 28 | Murthy opens Collections | Refused, correctly: "Collections are for the treasurer and the accountant." |

No console errors in either tab.

## Not yet tested on screen

- Meera paying by UPI and by bank transfer, and Lakshmi importing the demo statement. These need Meera and Lakshmi signed in (ports 8766 and 8767 are open for them).
- The "Held an election? Record the result here" line on the Society page shows only before an election is recorded; it was added after the reset, so it is checked in code only.
