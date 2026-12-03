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

Meera Kulkarni signed in at `localhost:8767` (Aditya typed the code), on a phone-width window.

| # | Test | Result |
|---|---|---|
| 29 | Meera, Flat statement, Pay ₹11,700 | Pass. "How do you want to pay?" with UPI and Bank transfer; no QR code yet |
| 30 | UPI | Pass. QR code, "Pay to Veracious Vanivillas Owners Association, veraciousvanivillas@demo" with Copy, the @demo note |
| 31 | UPI reference "12345" | Stopped on screen, correctly: "That doesn’t look like a UPI UTR: 12 digits." |
| 32 | Pay another way, Bank transfer | Pass. Account name, account number, IFSC `DEMO0000001`, bank, remarks reference `MSF6216325E5`, each with Copy; the DEMO IFSC note; NEFT, IMPS, RTGS |
| 33 | Switch to IMPS | Pass. Label "IMPS reference", help "12 digits", number keyboard; back to NEFT |
| 34 | Fill a demo reference, I’ve paid | Pass. `DEMON37647481385` recorded. Statement: "Paid 3 Dec 2026 by NEFT, reference DEMON37647481385. The accountant matches it to the bank statement." Dues today ₹0 |
| 35 | One payment only | Pass. B-304 has a single payment (method `neft`, `awaiting_match`); switching methods reused it |

Found and fixed: the bank transfer showed the account name "Veracious Vanivillas Co-operative Housing Society Ltd" while UPI showed "Veracious Vanivillas Owners Association". Migration 14 makes the account name match the UPI payee.

Lakshmi Rao (accountant) signed in at `localhost:8766` (Aditya typed the code).

| # | Test | Result |
|---|---|---|
| 36 | Collections before import | Pass. "₹30,038 matched, ₹36,788 waiting for the bank, 453 flats not yet paid." Waiting table shows Paid by (NEFT, UPI, IMPS) and Reference for B-304, D-101, B-702, E-108 |
| 37 | Use the demo statement | Pass. Preview: 6 lines, ₹43,300, "Demo: includes 1 credit for payments entered in this demo", the extra line being `NEFT/DEMON37647481385/FLAT B-304` |
| 38 | Import 6 lines | Pass. "6 lines imported. 3 payments matched. 1 payment’s amount differs from the bank." Now ₹58,276 matched, ₹8,550 waiting; D-101 shows "Bank shows ₹8,500" |
| 39 | Match D-101 to its ₹8,500 line | Refused, correctly: "The amounts differ: ₹8,550 paid, ₹8,500 in the bank. Reject it or ask the resident." |
| 40 | Import the demo statement again | Pass. No extra demo line (Meera's payment is matched); "0 lines imported, 5 already there." |
| 41 | Matched list | Pass. Each shows how it was paid: B-304 NEFT, A-605 UPI, D-903 UPI, A-201 NEFT, E-108 UPI, B-702 IMPS, with receipts |
| 42 | Meera's statement and bell | Pass. "Receipt R-26-00074, 3 Dec 2026, by NEFT"; notification "Payment received" |
| 43 | Ledger and log | Pass. Memos "Maintenance from B-304 by NEFT", "... B-702 by IMPS", "... E-108 by UPI"; log unbroken, 147 entries |

Found and fixed: at phone width the statement preview's date column wrapped and "2 Dec" overlapped the narration. The preview now puts the date under the narration, and long references wrap.

No console errors in any tab.

## Still to do

- The fingerprint step of Murthy's handover (test 26) is waiting for Aditya. Since 3 Dec 2026 fingerprints work on the share link only (the passkey site ID moved there), so do it on that link; the first time there it sets up a new fingerprint, then confirms.
- Found and fixed (migration 15): a corrected election result with an earlier date was ignored, so no Start handover button appeared. The result recorded last now counts.
- The "Held an election? Record the result here" line on the Society page shows only before an election is recorded; it was added after the reset, so it is checked in code only.
