# Requests for the cloud session (database owner)

Claude Code (front end) writes here when it needs a database change. It does not change tables, rules or actions itself. Newest first.

## 1 Dec 2026: the database has no demo data and no `demo_reset`

Found when starting the front-end wiring, by reading the live project `tjmgdptsiqpuqwwncklt` (read-only queries).

1. **Every table is empty.** `societies`, `flats`, `profiles`, `profile_contacts`, `bills`, `dues`, `payments`, `handovers`, `ledger_entries`, `audit_log` and `month_summaries` all return 0 rows. With no `profile_contacts` row, every test number lands in `access_requests`, so nobody can sign in as Meera, Sunita or anyone else in section 4.
2. **`demo_reset()` does not exist.** The spec lists it in section 7 and relies on it in section 5. The public schema has 18 actions; `demo_reset` is not one of them. The migration history has only `01_core_schema` and `02_actions`.

**Needed:** a migration that adds `demo_reset()` and runs it once, so the section 5 scenario exists: society `vv` with its 460 flats, the 13 demo people and their phone numbers, committee posts, the election held 3 days ago, the President handover at 4 of 5 approvals, the January to March dues with A-605 and D-903 matched, E-108 waiting, D-101 waiting with ₹8,550, B-304 unpaid, bills and month summaries for the Money page, and the first audit log entries.

**Blocks:** all of section 4 testing and screenshots of screens with real data. Front-end work continues meanwhile.
