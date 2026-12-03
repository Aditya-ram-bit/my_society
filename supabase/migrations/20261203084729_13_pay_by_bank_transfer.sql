-- 13_pay_by_bank_transfer
-- Asked by Aditya (3 Dec 2026): paying a bill starts by choosing how. UPI shows the QR code (or opens the UPI app)
-- only after UPI is picked. Bank transfer (NEFT, IMPS or RTGS, no gateway) shows the society's account number and
-- IFSC; the resident pays from their bank and enters the transaction reference (UTR), which the accountant matches
-- to the bank statement exactly like UPI. Money still goes straight to the society's account; MySociety never holds it.
--  * society_bank_accounts: the account residents pay into. Read only through start_payment (no read rule).
--    The demo account uses the IFSC DEMO0000001, which no bank accepts, so no money can move.
--  * payments.method: upi, bank (chosen, reference not yet entered), neft, imps or rtgs. The reference is checked
--    per method: UPI and IMPS 12 digits, NEFT 16 characters, RTGS 22 characters.
--  * start_payment(p_due, p_method) and submit_payment_ref(p_payment, p_method, p_ref). start_upi_payment and
--    submit_utr stay, as UPI shortcuts to them.
--  * Bank statement import keeps letters in references (NEFT and RTGS references have them).
--  * Demo: adds a NEFT payment already matched and an IMPS payment waiting for the bank.
-- Also: hand_over() says the right thing when the committee did not approve (status 'rejected', from migration 12).

create table if not exists public.society_bank_accounts (
  society_id text primary key references public.societies(id),
  account_name text not null,
  account_no text not null check (account_no ~ '^[0-9]{9,18}$'),
  ifsc text not null check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name text not null,
  branch text,
  updated_at timestamptz not null default now()
);
alter table public.society_bank_accounts enable row level security;
revoke all on public.society_bank_accounts from anon, authenticated;
insert into public.society_bank_accounts(society_id, account_name, account_no, ifsc, bank_name, branch)
values ('vv', 'Veracious Vanivillas Co-operative Housing Society Ltd', '50100023456789', 'DEMO0000001', 'Demo Bank (fictional)', 'Demo branch')
on conflict (society_id) do nothing;

-- One rule for what a transaction reference looks like, per method
create or replace function private.ref_ok(p_method text, p_ref text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(case p_method when 'upi' then p_ref ~ '^[0-9]{12}$' when 'imps' then p_ref ~ '^[0-9]{12}$'
                       when 'neft' then p_ref ~ '^[A-Z]{4}[A-Z0-9]{12}$' when 'rtgs' then p_ref ~ '^[A-Z]{4}[A-Z0-9]{18}$' end, false)
$$;
create or replace function private.method_label(p_method text) returns text
language sql immutable set search_path = '' as $$
  select case p_method when 'upi' then 'UPI' when 'neft' then 'NEFT' when 'imps' then 'IMPS' when 'rtgs' then 'RTGS' else 'bank transfer' end
$$;

alter table public.payments drop constraint payments_method_check;
alter table public.payments add constraint payments_method_check check (method in ('upi', 'bank', 'neft', 'imps', 'rtgs'));
alter table public.payments drop constraint payments_utr_check;
alter table public.payments add constraint payments_utr_check check (utr is null or private.ref_ok(method, utr));

-- Start paying a bill, by UPI or bank transfer. Returns what the resident needs to pay, and nothing else.
create or replace function public.start_payment(p_due uuid, p_method text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); d public.dues; p public.payments; s public.societies; a public.society_bank_accounts; v_flat text; v_note text;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  if p_method is null or p_method not in ('upi', 'bank') then raise exception 'Choose UPI or bank transfer.'; end if;
  select * into d from public.dues where id = p_due;
  if not found then raise exception 'Bill not found.'; end if;
  if not exists (select 1 from public.memberships where profile_id = v_me and flat_id = d.flat_id and status = 'active' and kind in ('owner', 'tenant')) then
    raise exception 'You can pay only for your own flat.'; end if;
  if exists (select 1 from public.payments where due_id = p_due and status in ('awaiting_match', 'matched')) then
    raise exception 'This bill is already paid or waiting for the bank match.'; end if;
  select * into s from public.societies where id = d.society_id;
  select * into a from public.society_bank_accounts where society_id = d.society_id;
  if p_method = 'upi' and s.upi_vpa is null then raise exception 'The society hasn''t added its UPI ID yet. Pay by bank transfer, or ask the treasurer.'; end if;
  if p_method = 'bank' and a.society_id is null then raise exception 'The society hasn''t added its bank account yet. Pay by UPI, or ask the treasurer.'; end if;
  select * into p from public.payments where due_id = p_due and payer_profile = v_me and status = 'started' order by created_at desc limit 1;
  if not found then
    insert into public.payments(society_id, flat_id, due_id, payer_profile, amount, ref, method)
    values (d.society_id, d.flat_id, d.id, v_me, d.amount, 'MS' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), p_method)
    returning * into p;
    perform private.log_event(d.society_id, 'payment.started', 'payment', p.id::text, jsonb_build_object('ref', p.ref, 'amount', p.amount, 'method', p_method));
  elsif p.method <> p_method then
    update public.payments set method = p_method where id = p.id returning * into p;
  end if;
  select flat_no into v_flat from public.flats where id = d.flat_id;
  v_note := 'Maintenance ' || v_flat || ' ' || to_char(d.period_start, 'Mon') || '-' || to_char(d.period_end, 'Mon YYYY');
  return jsonb_build_object('payment_id', p.id, 'ref', p.ref, 'amount', p.amount, 'method', p_method, 'note', v_note, 'flat', v_flat,
    'demo', coalesce(s.demo, false),
    'upi', case when p_method = 'upi' then jsonb_build_object('vpa', s.upi_vpa, 'payee', s.upi_payee) end,
    'bank', case when p_method = 'bank' then jsonb_build_object('account_name', a.account_name, 'account_no', a.account_no, 'ifsc', a.ifsc,
                                                             'bank_name', a.bank_name, 'branch', a.branch) end);
end $$;

-- After paying, the resident enters the reference from their app or bank. Checked per method, then matched if the bank line is in.
create or replace function public.submit_payment_ref(p_payment uuid, p_method text, p_ref text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); p public.payments; v_ref text := upper(regexp_replace(coalesce(p_ref, ''), '[^A-Za-z0-9]', '', 'g')); v_status text; v_flat text;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  select * into p from public.payments where id = p_payment for update;
  if not found or p.payer_profile <> v_me then raise exception 'Payment not found.'; end if;
  if p.status <> 'started' then raise exception 'This payment already has a reference.'; end if;
  if p_method is null or p_method not in ('upi', 'neft', 'imps', 'rtgs') then raise exception 'Choose how you paid.'; end if;
  if (p.method = 'upi') <> (p_method = 'upi') then raise exception 'This payment was started for %. Start again to pay another way.', private.method_label(p.method); end if;
  if not private.ref_ok(p_method, v_ref) then
    raise exception '%', case p_method when 'upi' then 'The UTR is the 12-digit number in your UPI app''s payment details.'
      when 'imps' then 'An IMPS reference has 12 digits.' when 'neft' then 'A NEFT reference has 16 letters and digits, starting with 4 letters.'
      else 'An RTGS reference has 22 letters and digits, starting with 4 letters.' end; end if;
  if exists (select 1 from public.payments where society_id = p.society_id and utr = v_ref and status <> 'rejected') then
    raise exception 'This reference is already recorded against another payment.'; end if;
  update public.payments set method = p_method, utr = v_ref, utr_at = now(), status = 'awaiting_match' where id = p.id;
  select flat_no into v_flat from public.flats where id = p.flat_id;
  perform private.log_event(p.society_id, 'payment.utr_submitted', 'payment', p.id::text, jsonb_build_object('utr', v_ref, 'amount', p.amount, 'method', p_method));
  perform private.notify_finance(p.society_id, private.method_label(p_method) || ' payment to match',
    v_flat || ' paid ' || private.inr(p.amount) || ' by ' || private.method_label(p_method) || '. Reference ' || v_ref || '.', 'collections');
  v_status := private.try_match(p.id);
  return jsonb_build_object('status', case when v_status = 'matched' then 'matched' else 'awaiting_match' end);
end $$;

-- The UPI-only actions from before stay, as shortcuts
create or replace function public.start_upi_payment(p_due uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jsonb;
begin
  j := public.start_payment(p_due, 'upi');
  return j || jsonb_build_object('vpa', j->'upi'->>'vpa', 'payee', j->'upi'->>'payee');
end $$;
create or replace function public.submit_utr(p_payment uuid, p_utr text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return public.submit_payment_ref(p_payment, 'upi', p_utr);
end $$;

-- References keep their letters (NEFT and RTGS), so they match what residents enter
create or replace function public.import_bank_lines(p_society text, p_lines jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_in int := 0; v_n int; l jsonb; v_matched int := 0; v_diff int := 0; r record; v_res text;
begin
  if not private.is_finance(p_society) then raise exception 'Only the treasurer or the accountant can import bank lines.'; end if;
  if jsonb_typeof(p_lines) <> 'array' then raise exception 'The statement could not be read.'; end if;
  if jsonb_array_length(p_lines) > 5000 then raise exception 'Import at most 5,000 lines at a time.'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    insert into public.bank_lines(society_id, value_date, amount, utr, narration, imported_by)
    values (p_society, (l->>'date')::date, (l->>'amount')::bigint,
            nullif(upper(regexp_replace(coalesce(l->>'utr', ''), '[^A-Za-z0-9]', '', 'g')), ''), left(l->>'narration', 200), private.me())
    on conflict do nothing;
    get diagnostics v_n = row_count; v_in := v_in + v_n;
  end loop;
  for r in select id from public.payments where society_id = p_society and status = 'awaiting_match' loop
    v_res := private.try_match(r.id);
    if v_res = 'matched' then v_matched := v_matched + 1; elsif v_res = 'amount_differs' then v_diff := v_diff + 1; end if;
  end loop;
  perform private.log_event(p_society, 'bank.imported', 'bank_lines', null, jsonb_build_object('lines', v_in, 'matched', v_matched));
  return jsonb_build_object('imported', v_in, 'skipped', jsonb_array_length(p_lines) - v_in, 'matched', v_matched, 'amount_differs', v_diff);
end $$;

-- The books say how it was paid
create or replace function private.match(p_payment uuid, p_line uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.payments; v_flat text; v_label text; v_receipt text;
begin
  select * into p from public.payments where id = p_payment for update;
  select f.flat_no, d.label into v_flat, v_label from public.flats f left join public.dues d on d.id = p.due_id where f.id = p.flat_id;
  v_receipt := 'R-' || to_char(now(), 'YY') || '-' || lpad(nextval('private.receipt_seq')::text, 5, '0');
  update public.bank_lines set payment_id = p.id where id = p_line;
  update public.payments set status = 'matched', matched_at = now(), matched_by = private.me(), receipt_no = v_receipt where id = p.id;
  insert into public.ledger_entries(society_id, entry_date, direction, amount, memo, sub, source_type, source_id, checked_by, created_by, demo)
  select p.society_id, b.value_date, 'in', p.amount, 'Maintenance from ' || v_flat || ' by ' || private.method_label(p.method), coalesce(v_label, '') || ', UTR ' || p.utr,
         'payment', p.id::text, coalesce(nullif(private.initials(private.name_of(private.me())), ''), 'Bank'), private.me(), true
    from public.bank_lines b where b.id = p_line;
  perform private.log_event(p.society_id, 'payment.matched', 'payment', p.id::text, jsonb_build_object('receipt', v_receipt, 'utr', p.utr, 'amount', p.amount, 'method', p.method));
  perform private.notify(p.payer_profile, p.society_id, 'Payment received',
    'Your ' || private.inr(p.amount) || ' for ' || v_flat || ' by ' || private.method_label(p.method) || ' matched the bank statement. Receipt ' || v_receipt || '.', 'payment-' || p.id);
end $$;

-- Demo: one payment of each kind. UPI matched (2), UPI waiting, UPI with a different amount in the bank,
-- NEFT matched, IMPS waiting. The demo statement (demo/bank-statement-dec-2026.csv) holds the lines for the waiting ones.
create or replace function private.seed_scenario() returns void
language plpgsql security definer set search_path = '' as $$
declare v_p uuid; v_l uuid; r record;
begin
  for r in select * from (values ('03','A-605','upi','602208114503', true, 'UPI/CR/602208114503/ANITA/A-605'),
                                 ('05','D-903','upi','602208771269', true, 'UPI/CR/602208771269/NARAYAN/D-903'),
                                 ('02','A-201','neft','DEMON26336000201', true, 'NEFT/DEMON26336000201/K MURTHY/A-201'),
                                 ('06','E-108','upi','602211384410', false, null),
                                 ('07','D-101','upi','602211990057', false, null),
                                 ('09','B-702','imps','633712345702', false, null)) x(n, flat, method, utr, matched, narration) loop
    insert into public.payments(society_id, flat_id, due_id, payer_profile, amount, ref, method, status, utr, utr_at)
    select 'vv', d.flat_id, d.id, ('00000000-0000-4000-8000-0000000000' || r.n)::uuid, d.amount,
           'MS' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), r.method, 'awaiting_match', r.utr, now() - interval '5 hours'
      from public.dues d join public.flats f on f.id = d.flat_id where f.society_id = 'vv' and f.flat_no = r.flat
    returning id into v_p;
    perform private.log_event('vv', 'payment.utr_submitted', 'payment', v_p::text, jsonb_build_object('utr', r.utr, 'method', r.method), ('00000000-0000-4000-8000-0000000000' || r.n)::uuid);
    if r.matched then
      insert into public.bank_lines(society_id, value_date, amount, utr, narration)
      select 'vv', current_date, p.amount, r.utr, r.narration from public.payments p where p.id = v_p returning id into v_l;
      perform private.match(v_p, v_l);
    end if;
  end loop;
end $$;

-- From migration 12: a handover the committee did not approve can't be handed over
create or replace function public.hand_over(p_handover uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_from timestamptz; v_wait integer;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  select * into r from public.handovers where id = p_handover for update;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  if r.from_profile <> v_me then
    raise exception 'Only %, the outgoing %, can hand over this post.', private.name_of(r.from_profile), private.post_label(r.post); end if;
  if r.status <> 'ready' then
    raise exception '%', case r.status when 'awaiting_approvals' then 'Not every committee member has voted yet.'
      when 'rejected' then 'The committee did not approve this round. Fix it and start a new round first.'
      when 'escalated' then 'This handover is with MySociety.' when 'completed' then 'This handover is already complete.' else 'This handover was cancelled.' end; end if;
  if not private.fresh_fingerprint() then raise exception 'Confirm with your fingerprint, face or screen lock first.'; end if;
  v_from := private.fingerprint_usable_from(r.society_id);
  if v_from is not null then
    select coalesce((select new_factor_wait_hours from public.society_settings where society_id = r.society_id), 24) into v_wait;
    raise exception 'For safety, a fingerprint set up in the last % hours can''t hand over a post. You can hand over from %.',
      v_wait, to_char(v_from at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI am'); end if;
  perform private.complete_handover(p_handover, 'outgoing', 'fingerprint');
  return jsonb_build_object('ok', true, 'complete', true,
    'message', 'Handover complete. ' || private.name_of(r.to_profile) || ' is now ' || private.post_label(r.post) || '.');
end $$;

revoke all on function private.ref_ok(text, text) from public, anon;
revoke all on function private.method_label(text) from public, anon;
revoke all on function public.start_payment(uuid, text) from public, anon;
grant execute on function public.start_payment(uuid, text) to authenticated;
revoke all on function public.submit_payment_ref(uuid, text, text) from public, anon;
grant execute on function public.submit_payment_ref(uuid, text, text) to authenticated;
