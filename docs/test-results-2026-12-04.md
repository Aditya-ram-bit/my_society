# Test results: works, the walkthrough and the e-office (Claude Code, 4 Dec 2026)

Live database `tjmgdptsiqpuqwwncklt`, branch `feature/supabase`, migrations 16, 17 and 18. Everything below went through the app's screens, signed in as each person, on one STP work from report to voucher. Ollama `qwen2.5:3b` ran on the laptop.

Who was where: Sunita Pai (committee, owns D-101) at `localhost:8766`; S. Narayan (treasurer) at `localhost:8767`; Lakshmi Rao (accountant) at `localhost:8765`, signed in by Aditya; the vendor page at `localhost:8765` while signed out.

## Works: the STP story

| # | Step | Result |
|---|---|---|
| 1 | Sunita starts the walkthrough and reports "STP outlet pipe burst" (form prefilled) | Pass. Work opens at Reported; the walkthrough card shows step 2 |
| 2 | Emergency clamp, ₹8,500 to AquaFix Services, no vote | Pass. Approved by Sunita; owners' ratify vote opens |
| 3 | Technician's visit: repair ₹45,000, replace ₹1,65,000 | Pass. Repair-or-replace vote opens for 460 flats, quorum 230 |
| 4 | D-101 votes Replace (pick, then confirm), then "Most vote: Replace" | Pass. 345 of 460 voted, Replace 270, Repair 75. Above ₹1,00,000, so 5 quotes needed |
| 5 | Invite 5 vendors | Pass. 5 one-time links shown once |
| 6 | A vendor link opened signed out, quote ₹1,58,000 | Pass. "Your sealed quote is in"; amounts stay hidden on the work page |
| 7 | Sample quotes for the other 4 | Pass. All 5 in, so quotes opened by themselves; status Shortlisting |
| 8 | Comparison table | Pass. Sorted by price; the 3 lowest are ticked |
| 9 | Shortlist EnviroTech, AquaFix, BlueLine with a reason | Pass. Owners' vendor vote opens |
| 10 | D-101 votes EnviroTech, then "Most vote: EnviroTech" | Pass. Awarded to EnviroTech STP Solutions, ₹1,53,500, 24 months warranty, about 13 days |
| 11 | "Most vote: Approve the fix" on the emergency clamp | Pass. Ratified: Approve 251, Reject 94 |
| 12 | Work has started, then 60% with a note, then Work is complete | Pass. Status In progress, then "Done, to pay" |

## E-office

| # | Said (as) | Result |
|---|---|---|
| 13 | "Has B-702 paid?" (Narayan) | Pass. Paid, waiting for the bank match; link to Collections |
| 14 | "kitne flats ka maintenance baaki hai" (Narayan) | Pass. 454 of 460 unpaid for January to March 2027, ₹44,25,864 outstanding, 3 waiting for a match |
| 15 | "How much have we collected this quarter?" (Narayan) | Pass. ₹30,038 from 3 flats; ₹25,088 waiting to be matched |
| 16 | "bills pending?" (Narayan) | Pass. 5 bills, ₹5,73,473, each listed; link to the bill queue |
| 17 | "Which works are waiting for payment?" (Narayan) | Pass. The STP work, EnviroTech, ₹1,53,500. Said "1 finished works are": fixed |
| 18 | "Pay the STP work" (Narayan) | Refused, correctly: the accountant prepares |
| 19 | `office_prepare` called directly as Narayan | Refused by the database: "The accountant prepares; the treasurer confirms." |
| 20 | "what's the weather tomorrow" (Narayan) | Pass. "I can't do that here." No guess |
| 21 | "Pay the STP work" (Lakshmi) | Pass. Voucher prepared: ₹1,53,500 to EnviroTech, as quoted and chosen by the owners; treasurer notified |
| 22 | "AquaFix ko 8500 ka voucher bana do STP clamp ke liye" (Lakshmi) | Pass. ₹8,500 to AquaFix for STP clamp. First try was lost: the screen redrew and dropped the cursor (fixed); the reply was formal to a casual line (fixed) |
| 23 | "match the payments with the bank statement" (Lakshmi) | Pass. Nothing to match: no waiting payment has the same reference and amount in the bank |
| 24 | Narayan confirms the STP payment | Pass. Voucher PV/2026/0001; the work is Paid and closed; walkthrough at step 10 |
| 25 | Narayan rejects the ₹8,500 voucher, first with no reason | Refused, correctly: a reason is needed. With "Payee should be AquaFix Services": Not confirmed, reason shown to the accountant |
| 26 | Work page, step 8 | Said only "Paid and closed". Now shows the voucher number, amount, payee, who prepared and who confirmed (migration 18) |

## Log and security

- Society log for the run: reported, emergency fix, inspected, 2 flat votes (Sunita's own), 3 demo vote fills, 3 votes closed, vendors invited, a quote received with no signed-in person, sample quotes, quotes opened, shortlisted, start, update, complete, 2 prepared (Lakshmi), confirmed, paid and rejected (Narayan).
- Hash chain: 208 entries for Veracious Vanivillas, none broken.
- Supabase security check after migration 18: nothing new. The findings are by design: every action checks the person inside; `quote_invite` and `submit_quote` are open to signed-out vendors but need a one-time link; the tables with no read rule are read only through actions.

## 5 Dec 2026: the paths left untested on 4 Dec

Migration 19, and changes to `js/eoffice.js` and `js/views-works.js`.

| # | Check | Result |
|---|---|---|
| 27 | Lakshmi: "Send reminders to the unpaid flats" | Pass. 454 flats, ₹44,25,864. Reply was casual to a formal line: fixed (tone now decided in code for Latin text) |
| 28 | Lakshmi: "B-304 ko reminder bhej do" | Pass. B-304, ₹11,700 |
| 29 | Narayan confirms both | Pass. 2 owners on the app reminded, 452 flats have no owner on the app; B-304's owner reminded. The screen said only "Confirmed": now the Recent list says who was reminded and that the rest need reminding another way |
| 30 | Phrases: 42 in English, Hinglish, Hindi and Kannada script, romanized Kannada; 8 of them held out | With the model 39/42 (held out 7/8); phrase rules alone, as on a shared link, 39/42 with no wrong action, only 3 "can't". Before the fixes: Kannada "please show the November report" became a one-flat reminder, "which bank credits have not been matched" became "match them" under the rules, Hindi "दिए" (gave) read as polite |
| 31 | Under ₹1,00,000: lift door closer, repair ₹6,000 or replace ₹18,000 | Pass. Owners chose repair (264 to 81), 3 quotes needed |
| 32 | Reissue a link, then open the old one | Pass. Old link: "not valid or has expired"; new link took a quote of ₹5,400 |
| 33 | Reissue a link that has answered; open quotes with 1 of 3 in | Refused, correctly, each with its own message |
| 34 | Sample quotes for the other 2 | Pass. Quotes opened by themselves and all 3 went to the owners' vote without a shortlist step |
| 35 | Cancel with no reason; cancel with a reason; vote after cancelling | Refused, done (votes closed), refused |
| 36 | Reissue near the deadline (migration 19) | Pass. A 1-day deadline moved to 2 days for both unanswered vendors |
| 37 | `private` functions from the browser | Refused: the API doesn't expose the schema |

Read, not run (they need 7 days to pass): a vote that ends with no quorum or a tie. Repair-or-replace goes back to Reported, and the committee records the visit again. Vendor goes back to Shortlisting, and the committee shortlists again. Ratify told owners "the committee can hold the vote again", which it can't: fixed in migration 19, and each failed vote now says what happens next on the work page.

## Not tested

- A vote or a vendor link actually running past its deadline (code read, see above).
- Speaking into the microphone: the browser pane has no microphone. Typing was used instead.
- Phones on a shared link (phrase rules instead of the model).
