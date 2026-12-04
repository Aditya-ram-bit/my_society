# MySociety v1 backend: committee handover, paying dues and the tamper-evident log

Written 1 Dec 2026 for the 2 Jan 2027 pitch. All data is fictional. Legal and tax points are not legal advice; confirm them with a professional.

## 1. Decisions (Aditya, 1 Dec 2026)

| Topic | Decision |
|---|---|
| Recording the election (step 0, added 3 Dec 2026) | A sitting committee member records the result in the app: the date (within the last 60 days), the signed result or minutes, and who was elected to each post. The form starts with the committee as it is now, so only the posts that change need picking. Everyone elected and the rest of the committee are told. From then on the Handovers tab shows for every member until every changed post is handed over. Committee members find it under Handovers at any time. |
| Who starts a handover (changed 3 Dec 2026) | The outgoing holder of the post, on the same page right after the result is recorded (**Start handover**). If the outgoing holder isn't on the app, the newly elected person starts it. |
| Approval layer | Every other sitting committee member must approve (unanimous). The two people in the handover do not vote on it. Starting sends each of them a notification ("Vote on the President handover"); they vote on their own Handovers page: **Approve**, or **Reject** with a reason (at least 8 characters). |
| The result (added 3 Dec 2026) | When every vote is in, the outgoing holder gets **Handover: see the result**. If all approved, a pop-up lists every approval; **Continue** goes to the person check and the fingerprint. If anyone rejected, the pop-up shows each reason. |
| Hand over (changed 2 Dec 2026, replaces the one-time codes) | Once every approval is in, the outgoing holder sees **Hand over** and presses it once, confirming with their fingerprint, face or screen lock. That single step moves the post: the outgoing holder's access for it ends and the incoming person's starts. The incoming person does nothing. |
| Check the person (added 2 Dec 2026) | Pressing Hand over first opens **Is this the right person?** with what is on record about the incoming person: flat and since when, share certificate, mobile (last 4 digits only), whether they have signed up, any committee post they hold now, what the recorded result says, and who recorded it and when. **Yes, hand over** asks for the fingerprint and moves the post. **No, change the person** lets the outgoing holder pick the right owner, see their details the same way and say why, confirmed by fingerprint. That corrects the recorded result for the post, starts every approval again for the new person, and tells the committee, both people and MySociety. Nothing moves until the committee approves again, so the outgoing holder can't hand the post to someone of their own choosing. |
| Fingerprint check | A Supabase passkey (Authentication, Passkeys). The database accepts Hand over only if the caller's signed sign-in token shows a passkey sign-in in the last 5 minutes, from the outgoing holder's own account. A newly added fingerprint can't hand over until the society's wait has passed. Adding or removing one is logged in the person's societies and the person is told. |
| MySociety's powers | Resolve an escalation, hand over for an outgoing holder who can't, cancel a handover, and change a society's handover settings (days to approve, 1 to 30; wait after a new fingerprint, 0 to 168 hours). Every one needs one team member to ask and a different one to approve; the committee is told and it is logged. |
| Rejection or silence (changed 3 Dec 2026) | A rejection, or no vote within the society's approval days (default 7), closes the round as **Not approved** and sends it back to the outgoing holder. They fix what is wrong and start a new round (everyone votes again, with a note on what changed), or change the person. Nothing moves until a round is approved. MySociety is told and can resolve or cancel it (two people). |
| Handovers tab (changed 3 Dec 2026) | Committee members always see it, second in their menu, because they record the election (step 0). Every other member sees it while posts are changing hands (an open handover, or an election in the last 60 days not yet fully handed over). On a phone it takes the second bottom tab; the tab it replaces is listed on the More page. |
| Elections in the app | Dropped for now (2 Dec 2026): an online vote may not count legally. Elections stay offline; the result is recorded in the app. |
| Paying dues (changed 3 Dec 2026) | In version 1. Pressing Pay first asks how: **UPI** (QR code on a laptop, Open UPI app on a phone) or **Bank transfer** (account name, account number, IFSC and the reference for the remarks, each with a Copy button; sent by NEFT, IMPS or RTGS). Either way the money goes straight to the society's own bank account and never passes through MySociety. The resident enters the reference (UTR) and the accountant matches it to the bank statement. No payment gateway yet. |
| What "transfer" means | No data moves. Documents belong to the society. The handover changes who holds the post, and the app's permissions follow the post. Bank signatories change at the bank. |

## 2. Architecture decision (ADR-001)

**Status:** Accepted. **Deciders:** Aditya and team.

**Context.** The demo stores everything in the browser. The pitch needs a real backend to show how sign-in, permissions, the committee handover and payments work, and why residents can trust the records. The team has 4½ weeks, front-end skills and no backend staff.

**Decision.** Supabase (Postgres, phone sign-in, file storage) in the Mumbai region. The browser can **read** what the read rules allow and can **change** data only by calling named database actions (`record_election`, `decide_handover`, `submit_payment_ref`, ...). Each action checks who is calling, writes the change and adds an entry to a hash-chained audit log in the same transaction.

| | A: Supabase, actions only (chosen) | B: Supabase with table-level write rules | C: Blockchain ledger |
|---|---|---|---|
| Complexity | Medium | Low at first, high to keep safe | High |
| Cost | Free plan for the demo | Free | Node or chain fees |
| Security story | Every change is one checked function and one log entry | Rules spread over many tables; easy to miss a hole | Strong tamper evidence, but MySociety's ability to act on handovers means it is not trustless anyway |
| Fit with the code | `MS.act.*` maps one to one onto actions | Needs client-side business rules | Poor |

**Why not a blockchain.** A chain's value is that no single party can rewrite or override it. MySociety must be able to step in on handovers and resolve disputes, so the system is centrally governed by design. What the pitch needs from "blockchain" is tamper evidence: that is what the hash-chained log gives. Each entry stores the fingerprint (SHA-256) of the entry before it, so editing, deleting or reordering any past entry breaks the chain, and `verify_audit_chain` finds the break. The log and the books are append-only (database triggers refuse edits; corrections are reversal entries).

**Known limit.** Whoever controls the database could rewrite the whole chain from some point onwards. Mitigation for later: print the latest fingerprint on each monthly statement or notice, so owners hold copies and a rewrite would not match.

**Consequences.** Easier: a clear security story, the front end stays plain JS, one place to audit. Harder: every new feature needs an action function. Revisit: amounts are whole rupees (move to paise before real money), SMS needs DLT registration, a payment gateway would replace manual matching.

## 3. The project

| | |
|---|---|
| Supabase project | `mysociety-demo`, ref `tjmgdptsiqpuqwwncklt`, region ap-south-1 (Mumbai), free plan |
| URL | `https://tjmgdptsiqpuqwwncklt.supabase.co` |
| Browser key (safe to ship) | `sb_publishable_Vu5zl7EQm0nmEPxcjoAfqw_RuBgDsBw` |
| Never in the repo or browser | the service-role (secret) key and the database password |

Anonymous visitors can call nothing and read nothing. Signed-in users read through row-level rules and write only through actions.

## 4. Demo people (test phone numbers, no SMS is sent)

Set up once in the Supabase dashboard, Authentication, Sign In / Providers, Phone:

1. Turn on the Phone provider and choose Twilio with placeholder values. Supabase requires an SMS provider even though it sends nothing to test numbers.
2. In Test Phone Numbers and OTPs, paste:
   `919000000001=123456,919000000002=123456,919000000003=123456,919000000004=123456,919000000005=123456,919000000006=123456,919000000007=123456,919000000008=123456,919000000009=123456,919000000010=123456,919000000011=123456,919000000091=123456,919000000092=123456`
3. Set Test OTPs Valid Until to 31 January 2027, so they stop working after the pitch. Anyone who knows a test number and its code can sign in as that person.

On first sign-in the database matches the phone number to the member list and links the account. In the app, send the number as `+919000000001`.

| Phone | Person | Role in the demo |
|---|---|---|
| 919000000001 | Meera Kulkarni | Owner, B-304. Pays her January to March bill live, by UPI or bank transfer. |
| 919000000002 | K. Murthy | Outgoing President, A-201. Records the election and starts the President handover. Paid his bill by NEFT. |
| 919000000003 | Anita D'Souza | Vice President. Not signed up, so MySociety enters her demo vote. |
| 919000000004 | R. Hegde | Outgoing Secretary. Not signed up. |
| 919000000005 | S. Narayan | Treasurer (approves bills, votes on handovers) |
| 919000000006 | Vivek Iyer | Joint Secretary, E-108. Not signed up. His UPI payment waits for the bank statement. |
| 919000000007 | Sunita Pai | Committee member, D-101. Votes on handovers. Her UPI payment differs from what the bank shows. |
| 919000000008 | Rohan Mehta | Elected President in the demo |
| 919000000009 | Kavya Menon | Owner, B-702. Elected Secretary in the demo; starts that handover because Hegde isn't on the app. Her IMPS payment waits for the bank statement. |
| 919000000010 | Lakshmi Rao | Accountant (imports the bank statement, matches payments) |
| 919000000011 | Rahul Shetty | Tenant, A-1203 |
| 919000000091 | Priya Nair | MySociety team |
| 919000000092 | Arjun Sen | MySociety team (the second approver) |

Any other number signs in but lands in `access_requests` for the committee, as in the brief.

## 5. The demo scenario (rebuilt by `demo_reset()`, changed 3 Dec 2026)

Veracious Vanivillas is the demo society (`societies.demo = true`). No election is recorded: the demo starts at step 0.

**Handover, round by round**
1. As K. Murthy (outgoing President): Handovers, Record the election result. Pick a date, press "Use the sample result (demo)" (attaches `demo/election-result-demo.pdf`), set President to Rohan Mehta and Secretary to Kavya Menon, and record it. The Handovers tab now shows for everyone.
2. On the same page, Murthy presses **Start handover** for President. The rest of the committee is notified.
3. S. Narayan and Sunita Pai vote in the app. Anita D'Souza, R. Hegde and Vivek Iyer haven't signed up, so a MySociety team member opens the handover and enters their votes ("They approve" or "One of them rejects"). The log marks these as demo votes and who entered them; this works only in the demo society.
4. To show a rejection: one rejects with a reason. Murthy sees "Your President handover was not approved", opens **Handover: see the result**, reads the reason and starts round 2 with a note on what he fixed.
5. When every vote in a round approves, Murthy sees **All 5 approved**, presses Continue, checks the person (Rohan Mehta) and confirms with his fingerprint. Rohan becomes President.
6. Secretary: R. Hegde isn't on the app, so Kavya Menon starts that handover herself.

**Payments**, January to March 2027 bills issued for all 460 flats:
- A-605 (₹11,700) and D-903 (₹9,788): paid by UPI, matched, with receipts.
- A-201 (Murthy, ₹8,550): paid by NEFT, matched.
- E-108 (₹6,750, UPI) and B-702 (Kavya, ₹9,788, IMPS): waiting for the bank. Importing the demo statement matches both.
- D-101 (₹8,550, UPI): the bank shows ₹8,500, so it doesn't match automatically. The accountant has to reject it or ask.
- B-304 (Meera, ₹11,700): unpaid. Pay it live: choose UPI or Bank transfer, then "Fill a demo reference" enters a reference in the right format. Then, as Lakshmi Rao, Collections, **Import the demo statement**: it adds a bank credit for each payment entered in the demo, so Meera's payment matches whichever way she paid.
- No money can move: the demo UPI ID ends in `@demo`, and the demo bank account's IFSC is `DEMO0000001`. Both are refused by every real app and bank.

The MySociety team can call `demo_reset()` before each rehearsal. The audit log is never reset; the reset itself is logged. The reset also links any sign-in whose phone number matches a demo person, so nobody gets stuck on "not on the member list".

Tested on 1 Dec 2026, as each person, inside a transaction that was rolled back: 43 checks covering both handovers, the objection and MySociety's two-person rule, the 5-try lockout and a new code, UPI with wrong, short and reused UTRs, bank import twice, the amount mismatch, bills, what Meera, Lakshmi and an anonymous visitor can read or write, the reset, and the log check (an edit behind the app's back is caught at the exact entry).

## 6. Tables (read-only from the browser)

`societies`, `flats`, `profiles` (names), `profile_contacts` (phones, visible to self, the committee and MySociety only), `memberships`, `committee_posts`, `society_staff`, `platform_staff`, `access_requests`, `elections`, `election_results`, `handovers`, `handover_approvals`, `staff_requests`, `notifications`, `month_summaries`, `bills`, `bill_decisions`, `dues`, `payments`, `bank_lines`, `ledger_entries`, `audit_log`, `works`, `work_polls`, `payment_vouchers`, and for the accounts team `office_requests`.

Also `society_bank_accounts` (the account residents pay into by bank transfer; no read rule, given out only by `start_payment` to someone paying their own due) and `society_settings` (handover settings per society; members read their own society's, changed only through MySociety's two-person requests). `handover_codes` and `code_inbox` were removed on 2 Dec 2026 with the codes. `work_votes`, `flat_voters`, `work_vendor_invites` and `work_quotes` have no read rule: they are read only through `work_detail`, so quote amounts stay sealed until opening and ballots stay secret.

Who reads what, briefly: members read their society's records, committee, bills, ledger, handovers and audit log. Residents see only their own flat's dues and payments. The committee and finance roles see all dues, payments and bank lines. Phone numbers are never visible to other residents.

Storage bucket `society-docs` (private), one folder per society (`vv/...`). Members may upload election results into `vv/elections/` and problem photos into `vv/works/`.

## 7. Actions (call with `supabase.rpc(name, args)`)

| Action | Who | Args | Returns |
|---|---|---|---|
| `my_context` | anyone signed in | none | `{profile, flats[], posts[], staff[], mysociety_team, access_request_pending}`; use it to pick the role and home screen |
| `record_election` | a sitting committee member, while no handover is open | `p_society, p_held_on` (within 60 days), `p_results [{post, profile_id}]`, `p_doc_path` (under `soc/elections/`) | election id; a new record replaces the last one (the result recorded last is in force, whatever its date) |
| `handover_plan` | members | `p_society` | `{can_record, election {id, held_on, recorded_by, recorded_at, doc_path, recent}, posts [{post, label, elected, holder {id, name, on_app}, changes, handover {id, status, round}, can_start}]}` |
| `start_handover` | the outgoing holder (or the elected person if the holder isn't on the app), from the current election only | `p_election, p_post` | handover id; asks every other committee member to vote |
| `decide_handover` | each approver | `p_handover, p_approve, p_reason` (8+ characters to reject) | `awaiting_approvals`, `ready` or `rejected` |
| `restart_handover` | the outgoing holder (as for starting) | `p_handover, p_note` (what was fixed) | `{ok, round}`. Status `rejected` only; fresh votes and deadline |
| `demo_fill_votes` | MySociety team, demo society only | `p_handover, p_reject` | votes entered for approvers who haven't signed up, logged as demo votes; with `p_reject` the first one rejects |
| `handover_status` | members | `p_handover` | everything the handover screen needs, incl. `settings`, `round`, `round_note`, `last_round {round, closed_at, approved[], rejected [{name, reason}], missing[]}`, `demo`, `ready_at`, `completed_by`, `confirmed_with` and `me` (`role`, `decision`, `can_hand_over`, `can_restart`, `can_change`, and for the outgoing holder `fingerprint: {set_up, usable_from}`) |
| `hand_over` | the outgoing holder | `p_handover` | `{ok, complete, message}`. Needs status `ready`, a passkey sign-in in the last 5 minutes (else "Confirm with your fingerprint, face or screen lock first.") and the society's wait after a new fingerprint |
| `handover_person` | the outgoing holder, the incoming person, MySociety | `p_handover`, optional `p_profile` (outgoing holder only: an active owner they might pick instead) | `{id, name, current, phone_last4, signed_up, flats [{flat, wing, floor, kind, status, since, cert_no}], posts [{post, since}], elected [post labels in this election], election {held_on, recorded_by, recorded_at, doc_path}, candidates}`. `candidates` (owners to pick from, not the two people in the handover) comes only for the outgoing holder while the handover is waiting or ready |
| `correct_handover_recipient` | the outgoing holder | `p_handover, p_profile, p_reason` (10 to 400 characters) | `{ok, status, message}`. Needs status `awaiting_approvals`, `ready` or `rejected`, an active owner who isn't either person already in the handover, and a passkey sign-in in the last 5 minutes. Corrects the election result for the post, restarts the approvals with a fresh deadline, logs `handover.recipient_corrected` and tells everyone |
| `staff_request` | MySociety team | `p_kind` (`resolve_escalation`, `hand_over_for_outgoing`, `cancel_handover`, `change_settings`), `p_reason` (a sentence), `p_handover`, and for settings `p_society, p_payload {approval_days, new_factor_wait_hours}` | request id |
| `staff_decide` | a **different** MySociety team member | `p_request, p_approve, p_note` | `done` or `rejected`; the committee is notified |
| `start_payment` | owner or tenant of the flat | `p_due, p_method` (`upi` or `bank`) | `{payment_id, ref, amount, method, note, flat, demo, upi {vpa, payee} or null, bank {account_name, account_no, ifsc, bank_name, branch} or null}`. Reuses a started payment for the same due |
| `submit_payment_ref` | the payer | `p_payment, p_method` (`upi`, `neft`, `imps`, `rtgs`; same family as chosen), `p_ref` | `{status}`: `awaiting_match` or `matched`. The finance team is told |
| `start_upi_payment`, `submit_utr` | as above | `p_due` / `p_payment, p_utr` | kept for older screens: UPI only |
| `import_bank_lines` | treasurer or accountant | `p_society, p_lines [{date, amount, utr, narration}]` (up to 5,000 lines; references keep letters) | `{imported, skipped, matched, amount_differs}` |
| `match_payment` | treasurer or accountant | `p_payment, p_line` | `matched`; refuses if amounts differ |
| `reject_payment` | treasurer or accountant | `p_payment, p_reason` | `rejected`; payer is notified |
| `decide_bill` | treasurer | `p_bill, p_act` (`approve` / `hold`), `p_note` (required to hold) | new status; approval posts a ledger entry |
| `reverse_ledger_entry` | treasurer | `p_entry, p_reason` | reversal entry id |
| `society_owners` | members | `p_society` | `[{profile_id, full_name, flat_no}]` of active owners, no phone numbers; for picking who was elected |
| `verify_audit_chain` | members | `p_society` | `{ok, checked, latest_fingerprint}` or `{ok:false, broken_at, ...}` |
| `mark_notifications_read` | anyone | `p_ids` (optional) | count |
| `report_issue` | members | `p_society, p_title, p_description, p_location, p_photo_path` (under `soc/works/`) | work id; the committee is told |
| `record_inspection` | committee | `p_work, p_tech_name, p_report, p_repair_est, p_replace_est` | opens the owners' repair-or-replace vote (7 days) and tells every owner |
| `emergency_fix` | committee | `p_work, p_amount` (1 to 25,000), `p_vendor, p_note` | approved without a vote; opens a ratify vote |
| `set_flat_voter` | an owner of the flat | `p_flat, p_profile` (an owner of that flat) | names the flat's voter; a sole owner votes without this |
| `cast_flat_vote` | the flat's voter | `p_poll, p_flat, p_choice` | one vote per flat; the log records that the flat voted, not how. Closes the vote once one choice has more than half of all flats or every flat has voted |
| `close_poll` | members, after the deadline | `p_poll` | result, or no quorum (under half of all flats) or a tie. Then: repair-or-replace goes back to reported (record the visit again); vendor goes back to shortlisting; ratify goes to the general body |
| `invite_vendors` | committee | `p_work, p_vendors [{name, phone}]` (up to 10), `p_days` | one-time links, shown once (stored as SHA-256 hashes). 5 quotes needed when the chosen estimate is above ₹1,00,000, else 3 |
| `reissue_vendor_link` | committee, for a vendor who hasn't answered | `p_invite` | `{name, phone, token, due}`: a new link; the old one stops working. Near or after the deadline, every unanswered vendor gets at least 2 more days |
| `quote_invite`, `submit_quote` | anyone with the link (signed out) | `p_token` / `p_token, p_amount, p_warranty_months, p_timeline_days, p_past_work, p_note` | the work's details / quote sealed; a link works once |
| `open_quotes` | committee, once every invited vendor has answered or after the deadline, and only with the required number of quotes | `p_work` | unseals every quote together (happens by itself when the last invited vendor answers) |
| `shortlist_quotes` | committee | `p_work, p_quote_ids` (3), `p_reason` (needed when more than 3 came in) | opens the owners' vendor vote; with exactly 3 this happens by itself |
| `work_progress` | committee | `p_work, p_step` (`start`, `update`, `complete`), `p_pct, p_note` | complete tells the owners and asks the accounts team to prepare payment |
| `cancel_work` | committee | `p_work, p_reason` | cancelled |
| `works_list`, `work_detail` | members | `p_society` / `p_work` | the list / everything the work page needs: polls (tally only after close), my flats' votes, invites (committee), quotes (after opening), `voucher {no, payee, amount, prepared_by, approved_by, at}` |
| `demo_fill_flat_votes`, `demo_fill_quotes` | committee or MySociety team, demo society only | `p_poll, p_lean` / `p_work` | votes for flats whose owners aren't on the app (logged as demo votes) / sample quotes for invited vendors |
| `office_ask` | treasurer or accountant | `p_society, p_kind, p_args` | answers from the books: check_payment, flat_dues, unpaid, collection, awaiting_match, unmatched_bank, bills_pending, bills_vendor, vendor_total, expense_by_category, month, works_to_pay, vouchers, requests |
| `office_prepare` | accountant | `p_society, p_kind` (voucher, work_payment, reminders, reminder_flat, match_payments), `p_args, p_said` | request; summary and amount computed in the database; the treasurer is told |
| `office_decide` | treasurer, never the preparer | `p_request, p_approve, p_note` (needed to reject) | confirming makes voucher `PV/<year>/<n>` (no money moves); a work payment re-checks the voted amount and closes the work |
| `office_cancel`, `office_list` | the preparer / treasurer or accountant | `p_request` / `p_society` | withdrawn / `{me {prepares, confirms}, requests}` |
| `demo_reset` | MySociety team | none | `{ok}` |

Errors come back as plain sentences meant for the screen (for example "Only the person elected to this post can start its handover."). Show `error.message` as it is.

### Handover states

```
election recorded --(outgoing holder: Start handover)--> awaiting_approvals (round 1)
awaiting_approvals --(every vote in, all approve)--> ready --(outgoing holder: Hand over + fingerprint)--> completed
        |                                             \--(MySociety, two people, hand over for them)--> completed
        +--(any reject, or deadline)--> rejected --(outgoing holder: new round)--> awaiting_approvals (round + 1)
                                           \--(MySociety, two people, resolve)--> ready
awaiting_approvals, ready or rejected --(outgoing holder: change the person + fingerprint)--> awaiting_approvals (round + 1)
MySociety (two people) can cancel from any open state --> cancelled
```

`escalated` stays for handovers escalated before 3 Dec 2026; MySociety resolves or cancels it the same way.

### Paying: UPI link and bank transfer

```
upi://pay?pa={vpa}&pn={payee}&am={amount}.00&cu=INR&tn={note}&tr={ref}
```

Encode each value with `encodeURIComponent`. Show it as a QR code on a laptop and as an "Open UPI app" link on a phone. The demo UPI IDs end in `@demo`, which no UPI app accepts, so no money can move by accident. For a live ₹1 rehearsal, the team can put a real society UPI ID in `societies.upi_vpa`.

Bank transfer shows the society's account from `society_bank_accounts`, each value with a Copy button, and the payment reference for the remarks. The resident says how it went (NEFT, IMPS or RTGS) and enters the reference. Formats: UPI and IMPS 12 digits; NEFT 16 letters and digits starting with the bank's 4-letter code; RTGS 22, the same way. Spaces and dashes are dropped and letters made capitals before checking. The demo account (IFSC `DEMO0000001`) can't receive money.

### Work states

```
reported --(committee: technician's visit)--> option_vote --(owners: repair or replace)--> quoting
quoting --(all quotes in, or deadline)--> shortlisting --(committee: 3 with a reason)--> vendor_vote
vendor_vote --(owners)--> awarded --> in_progress --> completed --(accountant prepares, treasurer confirms)--> closed
option_vote without quorum or tied --> reported.   Any state before completed --(committee, with a reason)--> cancelled
```

### Payment states

`started` (method chosen; `method` is `upi` or `bank`) → `awaiting_match` (reference entered; `method` becomes `upi`, `neft`, `imps` or `rtgs`) → `matched` (bank line found, receipt issued, ledger entry posted) or `rejected` (with a reason the resident sees).

## 8. Screens to build (visual direction and final approval: Aditya)

Use the existing tokens and components only. No new colours or fonts. Sentence case, no all-caps labels, no card shadows, no icons in headings.

1. **Sign-in by phone.** Phone number, then a 6-digit code. Unknown number: "Your number isn't on the member list. We've asked the committee to add you."
2. **Handover tracker** (`#handover-{id}`). The post, outgoing and incoming names, the deadline. Approvals as a list of names with "Approved, 20 Nov" or "Waiting". Then "Handed over by K. Murthy". Numbered steps (approvals, then hand over). States: waiting for approvals, ready to hand over, with MySociety (show the reason), complete (says who handed over and how), cancelled. Approvers see Approve and Object (Object asks for a reason). Every member can open it read-only: that is the transparency point.
3. **Hand over** (on the tracker, outgoing holder only, once ready). "When you hand over, Rohan Mehta becomes President at once and your access as President ends. Your flat access stays. This can't be undone." One button, "Hand over to Rohan Mehta". It opens **Is this the right person?** with the incoming person's details (see section 1); "Yes, hand over to Rohan Mehta" then asks for the fingerprint. "No, change the person" shows the owners with a search, the picked person's details and a reason box; "Change to Kavya Menon" asks for the fingerprint and sends the handover back for approval. The first time it asks twice (set up, then confirm). A **Fingerprint for handovers** card on More lists, adds and removes fingerprints.
4. **Record the election and start** (step 0; changed 3 Dec 2026). A sitting committee member records the date, the result document and the elected owner for each post (prefilled with the committee as it is now, showing "Now: K. Murthy" under each). The same page then lists the posts that change; the outgoing holder of each presses "Start handover". Approvers see "Your vote is needed" on Handovers with Approve and Reject. The outgoing holder gets "Handover: see the result" when the round closes.
5. **MySociety desk** (`#team`, always in the team's tabs). Handovers with MySociety, open handovers, requests waiting for a second person. Act on a handover (pick the handover and action, write the reason) and change the society's handover settings. Approving your own request shows "A second team member must approve this."
6. **Pay maintenance** (sheet from the flat statement; changed 3 Dec 2026). Amount and period, then "How do you want to pay?": UPI or Bank transfer. UPI: the QR code (laptop) or Open UPI app (phone), and the UPI ID with Copy. Bank transfer: account name, number, IFSC, bank and the remarks reference, each with Copy. Then "After you pay": how it was sent (bank only), the reference, "I've paid", or "Pay another way". After that: "Paid. Waiting for the bank match", and later the receipt number and how it was paid.
7. **Collections** (treasurer and accountant). Headline as a sentence, like the money card: "₹21,488 matched, ₹15,300 waiting for the bank, 456 flats not yet paid." Then Import bank statement (CSV), then a table of payments waiting (flat, amount, paid by, reference, days waiting, Match or Reject). In the demo, "Import the demo statement" also adds a bank credit for each payment entered in the demo. Every amount links to its payment or bank line. No chart for the demo: four numbers and a table say it better.
8. **Log check** (Society page, all members). "Society log: 31 entries, unbroken. Latest fingerprint 4f2a...c91e." Button "Check again" calls `verify_audit_chain`. Below, the last 20 log entries in plain words.

Every screen needs loading, empty and error states, keyboard focus and reduced motion, as in the rest of the demo.

## 9. How the front end connects

- Vendor `@supabase/supabase-js` (UMD build) into `js/vendor/`; no CDN.
- `js/config.js` holds the URL and the browser key above.
- New `js/backend.js` implements the same `MS.sel` / `MS.act` interface as `js/store.js`, backed by Supabase. `js/store.js` stays as the **offline mode** (switch in More, or `?offline=1`), so the pitch still works if the venue Wi-Fi fails.
- Proposals, meetings, notices and documents stay on the local seed for now (phase 2).
- Never add insert, update or delete rules to tables; add an action instead.

## 10. Still open

- Real SMS needs a DLT-registered sender in India; the pitch uses test numbers.
- Passkeys: the site ID in Authentication, Passkeys is `localhost` (origins `http://localhost:8765` to `8768`); `passkeyHosts` in `js/config.js` must match it. On 3 Dec 2026 it was moved to a share link for a demo and back after a laptop crash. For phones, it needs the app's final https address (e.g. Vercel). A fingerprint is tied to the site ID, so after a change everyone sets theirs up again (the first hand-over on a new device or address does it).
- Payment gateway (automatic confirmation) after version 1; RBI rules on payment aggregators apply to anyone who holds the money. Not legal advice.
- DPDP consent wording for phone numbers and the audit log.
- Amounts in paise before any real money.
