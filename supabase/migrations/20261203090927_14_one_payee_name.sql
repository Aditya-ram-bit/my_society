-- 14_one_payee_name (Claude Code, 3 Dec 2026)
-- The demo bank account's name now matches the society's UPI payee name, so a resident sees one name
-- whichever way they pay. Data only; no schema change.
update public.society_bank_accounts a
   set account_name = s.upi_payee, updated_at = now()
  from public.societies s
 where s.id = a.society_id and a.society_id = 'vv' and s.upi_payee is not null;
