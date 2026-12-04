-- 17 E-office for the accounts team: ask in plain words, prepare, confirm.
-- Questions (office_ask) are answered at once from the books; every figure is computed here, never by the
-- language model in the browser. Anything that touches money or writes to owners is only prepared
-- (office_prepare, by the accountant) and happens when the treasurer confirms it (office_decide); the person
-- who prepared a request can never confirm it. Nothing here moves money: a confirmed payment becomes a
-- numbered payment voucher that every member can see. A voucher for a finished work closes the work.

create table public.office_requests (
  id uuid primary key default gen_random_uuid(),
  society_id text not null references public.societies(id),
  kind text not null check (kind in ('voucher', 'work_payment', 'reminders', 'reminder_flat', 'match_payments')),
  args jsonb not null default '{}',
  summary text not null,
  amount bigint,
  said text check (length(said) <= 1000),                 -- what the accountant said or typed
  prepared_by uuid not null references public.profiles(id),
  prepared_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'done', 'rejected', 'cancelled')),
  decided_by uuid references public.profiles(id),
  decided_at timestamptz,
  decision_note text check (length(decision_note) <= 500),
  result jsonb,
  demo boolean not null default false
);
create index office_requests_soc on public.office_requests(society_id, prepared_at desc);

create table public.payment_vouchers (
  id uuid primary key default gen_random_uuid(),
  society_id text not null references public.societies(id),
  voucher_no text not null,
  payee text not null,
  amount bigint not null check (amount > 0),
  purpose text not null,
  work_id uuid references public.works(id),
  request_id uuid not null references public.office_requests(id),
  prepared_by uuid not null references public.profiles(id),
  approved_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  demo boolean not null default false,
  unique (society_id, voucher_no)
);

alter table public.office_requests enable row level security;
alter table public.payment_vouchers enable row level security;
create policy "accounts team reads e-office requests" on public.office_requests for select using (private.is_finance(society_id));
create policy "members read payment vouchers" on public.payment_vouchers for select using (private.can_see(society_id));

/* ---------- helpers ---------- */
create function private.is_accountant(soc text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.society_staff s where s.society_id = soc and s.profile_id = private.me() and s.role = 'accountant' and s.active) $$;

-- paid (matched to the bank), awaiting_match (resident paid, not yet matched) or unpaid
create function private.due_state(p_due uuid) returns text language sql stable security definer set search_path to '' as $$
  select case when exists (select 1 from public.payments p where p.due_id = p_due and p.status = 'matched') then 'paid'
              when exists (select 1 from public.payments p where p.due_id = p_due and p.status = 'awaiting_match') then 'awaiting_match'
              else 'unpaid' end $$;

-- The dues period a question is about: the one containing p_month (YYYY-MM), else the latest one issued
create function private.dues_period(soc text, p_month text) returns date language sql stable security definer set search_path to '' as $$
  select case when p_month ~ '^[0-9]{4}-[0-9]{2}$'
    then (select max(d.period_start) from public.dues d where d.society_id = soc and d.period_start <= to_date(p_month, 'YYYY-MM') and d.period_end >= to_date(p_month, 'YYYY-MM'))
    else (select max(d.period_start) from public.dues d where d.society_id = soc and d.issued_on <= current_date) end $$;

create function private.flat_id_of(soc text, p_flat text) returns uuid language plpgsql stable security definer set search_path to '' as $$
declare v uuid;
begin
  select id into v from public.flats where society_id = soc and upper(flat_no) = upper(trim(coalesce(p_flat, '')));
  if v is null then raise exception 'There is no flat %.', coalesce(nullif(trim(p_flat), ''), '(none given)'); end if;
  return v;
end $$;

/* ---------- questions: answered at once, read only ---------- */
create function public.office_ask(p_society text, p_kind text, p_args jsonb default '{}')
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare a jsonb := coalesce(p_args, '{}'); v_start date; v_flat uuid; v_vendor text := lower(trim(coalesce(a->>'vendor', ''))); r jsonb;
begin
  if not private.is_finance(p_society) then raise exception 'The e-office is for the accounts team.'; end if;
  if p_kind in ('check_payment', 'flat_dues') then v_flat := private.flat_id_of(p_society, a->>'flat'); end if;
  if p_kind in ('bills_vendor', 'vendor_total') and length(v_vendor) < 2 then raise exception 'Which vendor?'; end if;
  if p_kind in ('unpaid', 'collection') then
    v_start := private.dues_period(p_society, a->>'month');
    if v_start is null then raise exception 'No maintenance was billed for %.', coalesce(a->>'month', 'that period'); end if;
  end if;

  if p_kind = 'check_payment' then
    select jsonb_build_object('flat', f.flat_no, 'label', d.label, 'amount', d.amount, 'due_on', d.due_on, 'state', private.due_state(d.id),
      'receipt', (select p.receipt_no from public.payments p where p.due_id = d.id and p.status = 'matched' limit 1),
      'paid_at', (select coalesce(p.matched_at, p.utr_at) from public.payments p where p.due_id = d.id and p.status in ('matched', 'awaiting_match') order by p.created_at desc limit 1))
      into r from public.dues d join public.flats f on f.id = d.flat_id where d.flat_id = v_flat order by d.period_start desc limit 1;
    r := coalesce(r, jsonb_build_object('flat', upper(a->>'flat'), 'state', 'none'));
  elsif p_kind = 'flat_dues' then
    select jsonb_build_object('flat', min(f.flat_no), 'dues', jsonb_agg(jsonb_build_object('label', d.label, 'amount', d.amount, 'due_on', d.due_on, 'state', private.due_state(d.id)) order by d.period_start desc))
      into r from public.dues d join public.flats f on f.id = d.flat_id where d.flat_id = v_flat;
  elsif p_kind in ('unpaid', 'collection') then
    with d as (select d.*, f.flat_no, private.due_state(d.id) st from public.dues d join public.flats f on f.id = d.flat_id
                where d.society_id = p_society and d.period_start = v_start)
    select jsonb_build_object('label', min(label), 'due_on', min(due_on), 'flats', count(*), 'due_amount', coalesce(sum(amount), 0),
      'paid', count(*) filter (where st = 'paid'), 'paid_amount', coalesce(sum(amount) filter (where st = 'paid'), 0),
      'awaiting', count(*) filter (where st = 'awaiting_match'), 'awaiting_amount', coalesce(sum(amount) filter (where st = 'awaiting_match'), 0),
      'unpaid', count(*) filter (where st = 'unpaid'), 'unpaid_amount', coalesce(sum(amount) filter (where st = 'unpaid'), 0),
      'sample', (select jsonb_agg(x.flat_no) from (select flat_no from d where st = 'unpaid' order by flat_no limit 12) x)) into r from d;
  elsif p_kind = 'awaiting_match' then
    select jsonb_build_object('count', count(*), 'total', coalesce(sum(p.amount), 0), 'list', coalesce(jsonb_agg(jsonb_build_object('flat', f.flat_no, 'amount', p.amount,
      'method', p.method, 'utr', p.utr, 'at', p.utr_at) order by p.utr_at) filter (where true), '[]'))
      into r from public.payments p join public.flats f on f.id = p.flat_id where p.society_id = p_society and p.status = 'awaiting_match';
  elsif p_kind = 'unmatched_bank' then
    select jsonb_build_object('count', count(*), 'total', coalesce(sum(b.amount), 0), 'list', coalesce(jsonb_agg(jsonb_build_object('date', b.value_date, 'amount', b.amount,
      'utr', b.utr, 'narration', b.narration) order by b.value_date), '[]'))
      into r from public.bank_lines b where b.society_id = p_society and b.payment_id is null;
  elsif p_kind = 'bills_pending' then
    select jsonb_build_object('count', count(*), 'total', coalesce(sum(b.amount), 0), 'list', coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'vendor', b.vendor, 'amount', b.amount,
      'date', b.bill_date, 'cat', b.cat) order by b.bill_date), '[]'))
      into r from public.bills b where b.society_id = p_society and b.status = 'pending';
  elsif p_kind = 'bills_vendor' then
    select jsonb_build_object('vendor', a->>'vendor', 'count', count(*), 'total', coalesce(sum(b.amount), 0), 'list', coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'vendor', b.vendor,
      'amount', b.amount, 'date', b.bill_date, 'status', b.status) order by b.bill_date desc), '[]'))
      into r from public.bills b where b.society_id = p_society and position(v_vendor in lower(b.vendor)) > 0;
  elsif p_kind = 'vendor_total' then
    select jsonb_build_object('vendor', a->>'vendor',
      'bills_approved', (select coalesce(sum(b.amount), 0) from public.bills b where b.society_id = p_society and b.status = 'approved' and position(v_vendor in lower(b.vendor)) > 0),
      'bills_pending', (select coalesce(sum(b.amount), 0) from public.bills b where b.society_id = p_society and b.status = 'pending' and position(v_vendor in lower(b.vendor)) > 0),
      'vouchers', (select coalesce(sum(v.amount), 0) from public.payment_vouchers v where v.society_id = p_society and position(v_vendor in lower(v.payee)) > 0)) into r;
  elsif p_kind = 'expense_by_category' then
    select jsonb_build_object('period', coalesce(a->>'month', (select max(period) from public.bills where society_id = p_society)),
      'list', coalesce(jsonb_agg(jsonb_build_object('cat', x.cat, 'total', x.total, 'bills', x.n) order by x.total desc), '[]'), 'total', coalesce(sum(x.total), 0))
      into r from (select b.cat, sum(b.amount) total, count(*) n from public.bills b where b.society_id = p_society
                    and b.period = coalesce(a->>'month', (select max(period) from public.bills where society_id = p_society)) group by b.cat) x;
  elsif p_kind = 'month' then
    select to_jsonb(m) into r from public.month_summaries m where m.society_id = p_society
      and m.period = coalesce(a->>'month', (select max(period) from public.month_summaries where society_id = p_society));
    if r is null then raise exception 'There is no month summary for %.', coalesce(a->>'month', 'any month'); end if;
  elsif p_kind = 'works_to_pay' then
    select jsonb_build_object('count', count(*), 'list', coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'title', w.title, 'vendor', q.vendor_name, 'amount', q.amount,
      'completed_at', w.completed_at) order by w.completed_at), '[]'))
      into r from public.works w join public.work_quotes q on q.id = w.awarded_quote_id where w.society_id = p_society and w.status = 'completed';
  elsif p_kind = 'vouchers' then
    select jsonb_build_object('list', coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]')) into r
      from (select jsonb_build_object('no', v.voucher_no, 'payee', v.payee, 'amount', v.amount, 'purpose', v.purpose, 'created_at', v.created_at) x
              from public.payment_vouchers v where v.society_id = p_society order by v.created_at desc limit 10) s;
  elsif p_kind = 'requests' then
    select jsonb_build_object('list', coalesce(jsonb_agg(jsonb_build_object('summary', o.summary, 'by', private.name_of(o.prepared_by), 'at', o.prepared_at) order by o.prepared_at), '[]'))
      into r from public.office_requests o where o.society_id = p_society and o.status = 'pending';
  else
    raise exception 'I can''t answer that.';
  end if;
  return jsonb_build_object('kind', p_kind) || coalesce(r, '{}');
end $$;

/* ---------- prepare: the accountant ---------- */
create function public.office_prepare(p_society text, p_kind text, p_args jsonb default '{}', p_said text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare a jsonb := coalesce(p_args, '{}'); v_me uuid := private.me(); v_sum text; v_amt bigint; v_args jsonb; v_id uuid; v_n int;
        v_start date; v_flat uuid; w public.works; q public.work_quotes; d public.dues; v_label text; v_payee text; v_purpose text; v_pairs jsonb;
begin
  if not private.is_accountant(p_society) then raise exception 'The accountant prepares; the treasurer confirms.'; end if;
  if p_kind = 'voucher' then
    v_payee := trim(coalesce(a->>'payee', '')); v_purpose := trim(coalesce(a->>'purpose', ''));
    v_amt := case when a->>'amount' ~ '^[0-9]{1,9}$' then (a->>'amount')::bigint end;
    if length(v_payee) < 2 then raise exception 'Who is the payment to?'; end if;
    if coalesce(v_amt, 0) not between 1 and 5000000 then raise exception 'How much? Say the amount in rupees.'; end if;
    if length(v_purpose) < 3 then raise exception 'What is the payment for?'; end if;
    v_args := jsonb_build_object('payee', left(v_payee, 80), 'amount', v_amt, 'purpose', left(v_purpose, 300));
    v_sum := 'Payment voucher: ' || private.inr(v_amt) || ' to ' || left(v_payee, 80) || ' for ' || left(v_purpose, 300) || '.';
  elsif p_kind = 'work_payment' then
    select count(*) into v_n from public.works x where x.society_id = p_society and x.status = 'completed'
       and (a->>'work' is null or x.id::text = a->>'work' or position(lower(a->>'work') in lower(x.title)) > 0);
    if v_n = 0 then raise exception 'No finished work is waiting for payment%.', coalesce(' that matches "' || (a->>'work') || '"', ''); end if;
    if v_n > 1 then raise exception 'More than one finished work is waiting for payment. Say which.'; end if;
    select * into w from public.works x where x.society_id = p_society and x.status = 'completed'
       and (a->>'work' is null or x.id::text = a->>'work' or position(lower(a->>'work') in lower(x.title)) > 0);
    if exists (select 1 from public.office_requests o where o.society_id = p_society and o.kind = 'work_payment' and o.status = 'pending' and o.args->>'work_id' = w.id::text) then
      raise exception 'A payment for this work is already waiting for the treasurer.';
    end if;
    select * into q from public.work_quotes where id = w.awarded_quote_id;
    v_amt := q.amount;
    v_args := jsonb_build_object('work_id', w.id, 'payee', q.vendor_name, 'amount', q.amount, 'purpose', 'Payment for ' || w.title);
    v_sum := 'Payment voucher: ' || private.inr(q.amount) || ' to ' || q.vendor_name || ' for ' || w.title || ', as quoted and chosen by the owners.';
  elsif p_kind = 'reminders' then
    v_start := private.dues_period(p_society, a->>'month');
    select count(*), sum(x.amount), min(x.label) into v_n, v_amt, v_label from public.dues x
     where x.society_id = p_society and x.period_start = v_start and private.due_state(x.id) = 'unpaid';
    if coalesce(v_n, 0) = 0 then raise exception 'Every flat has paid or is waiting for a match for this period.'; end if;
    v_args := jsonb_build_object('period_start', v_start);
    v_sum := 'Remind the owners of ' || v_n || ' flats with ' || private.inr(v_amt) || ' unpaid for ' || v_label || '.';
    v_amt := null;
  elsif p_kind = 'reminder_flat' then
    v_flat := private.flat_id_of(p_society, a->>'flat');
    select * into d from public.dues x where x.flat_id = v_flat order by x.period_start desc limit 1;
    if not found or private.due_state(d.id) <> 'unpaid' then raise exception '% has nothing unpaid.', upper(a->>'flat'); end if;
    v_args := jsonb_build_object('flat_id', v_flat, 'due_id', d.id);
    v_sum := 'Remind ' || (select flat_no from public.flats where id = v_flat) || ' of ' || private.inr(d.amount) || ' unpaid (' || d.label || ', due ' || to_char(d.due_on, 'DD Mon') || ').';
  elsif p_kind = 'match_payments' then
    select coalesce(jsonb_agg(jsonb_build_object('payment', x.pid, 'line', x.lid)), '[]'), count(*), sum(x.amount) into v_pairs, v_n, v_amt
      from (select distinct on (b.id) p.id pid, b.id lid, p.amount from public.payments p
              join public.bank_lines b on b.society_id = p.society_id and b.payment_id is null and upper(b.utr) = upper(p.utr) and b.amount = p.amount
             where p.society_id = p_society and p.status = 'awaiting_match' order by b.id, p.utr_at) x;
    if v_n = 0 then raise exception 'No payment waiting for a match has the same UTR and amount on the bank statement.'; end if;
    v_args := jsonb_build_object('pairs', v_pairs);
    v_sum := 'Match ' || v_n || ' resident payments (' || private.inr(v_amt) || ') to the bank statement: same UTR, same amount.';
  else
    raise exception 'That isn''t something the e-office can prepare.';
  end if;
  insert into public.office_requests(society_id, kind, args, summary, amount, said, prepared_by, demo)
  values (p_society, p_kind, v_args, v_sum, v_amt, left(p_said, 1000), v_me, coalesce((select s.demo from public.societies s where s.id = p_society), false))
  returning id into v_id;
  perform private.log_event(p_society, 'office.prepared', 'office_request', v_id::text, jsonb_strip_nulls(jsonb_build_object('kind', p_kind, 'summary', v_sum, 'amount', v_amt)));
  insert into public.notifications(profile_id, society_id, title, body, link)
  select distinct c.profile_id, p_society, 'To confirm in the e-office', v_sum, 'office' from public.committee_posts c
   where c.society_id = p_society and c.active and c.post = 'treasurer' and c.profile_id <> v_me;
  return jsonb_build_object('id', v_id, 'summary', v_sum, 'amount', v_amt);
end $$;

create function public.office_cancel(p_request uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare r public.office_requests;
begin
  select * into r from public.office_requests where id = p_request for update;
  if not found or r.prepared_by is distinct from private.me() then raise exception 'Only the person who prepared it can withdraw it.'; end if;
  if r.status <> 'pending' then raise exception 'This is already decided.'; end if;
  update public.office_requests set status = 'cancelled', decided_at = now() where id = r.id;
  perform private.log_event(r.society_id, 'office.withdrawn', 'office_request', r.id::text, jsonb_build_object('summary', r.summary));
  return jsonb_build_object('status', 'cancelled');
end $$;

/* ---------- confirm: the treasurer, never the preparer ---------- */
create function public.office_decide(p_request uuid, p_approve boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare r public.office_requests; v_me uuid := private.me(); v_res jsonb; v_no text; v_vid uuid; w public.works; q public.work_quotes;
        v_n int := 0; v_off int := 0; x jsonb; p public.payments; d public.dues;
begin
  select * into r from public.office_requests where id = p_request for update;
  if not found or not private.is_finance(r.society_id) then raise exception 'Request not found.'; end if;
  if not private.has_post(r.society_id, 'treasurer') then raise exception 'Only the treasurer confirms.'; end if;
  if r.prepared_by = v_me then raise exception 'You prepared this, so you can''t confirm it. The accountant prepares; the treasurer confirms.'; end if;
  if r.status <> 'pending' then raise exception 'This is already decided.'; end if;
  if not coalesce(p_approve, false) then
    if length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Say in a line why not, so the accountant can fix it.'; end if;
    update public.office_requests set status = 'rejected', decided_by = v_me, decided_at = now(), decision_note = left(trim(p_note), 500) where id = r.id;
    perform private.log_event(r.society_id, 'office.rejected', 'office_request', r.id::text, jsonb_build_object('summary', r.summary, 'reason', left(trim(p_note), 500)));
    perform private.notify(r.prepared_by, r.society_id, 'Not confirmed', r.summary || ' Reason: ' || left(trim(p_note), 200), 'office');
    return jsonb_build_object('status', 'rejected');
  end if;

  if r.kind in ('voucher', 'work_payment') then
    if r.kind = 'work_payment' then
      select * into w from public.works where id = (r.args->>'work_id')::uuid for update;
      select * into q from public.work_quotes where id = w.awarded_quote_id;
      if w.status <> 'completed' then raise exception 'This work is no longer waiting for payment.'; end if;
      if q.amount <> (r.args->>'amount')::bigint then raise exception 'The amount no longer matches the voted quote. Ask the accountant to prepare it again.'; end if;
    end if;
    perform pg_advisory_xact_lock(hashtext('voucher:' || r.society_id));
    v_no := 'PV/' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '/' ||
            lpad(((select count(*) from public.payment_vouchers v where v.society_id = r.society_id) + 1)::text, 4, '0');
    insert into public.payment_vouchers(society_id, voucher_no, payee, amount, purpose, work_id, request_id, prepared_by, approved_by, demo)
    values (r.society_id, v_no, r.args->>'payee', (r.args->>'amount')::bigint, r.args->>'purpose', w.id, r.id, r.prepared_by, v_me, r.demo)
    returning id into v_vid;
    if w.id is not null then
      update public.works set status = 'closed', updated_at = now() where id = w.id;
      perform private.log_event(w.society_id, 'work.paid', 'work', w.id::text, jsonb_build_object('voucher', v_no, 'vendor', q.vendor_name, 'amount', q.amount));
      perform private.notify_owners(w.society_id, 'Paid and closed: ' || w.title, q.vendor_name || ' paid ' || private.inr(q.amount) || ', voucher ' || v_no || '.', 'work-' || w.id);
    end if;
    v_res := jsonb_build_object('voucher', v_no, 'amount', (r.args->>'amount')::bigint, 'payee', r.args->>'payee');
  elsif r.kind in ('reminders', 'reminder_flat') then
    for d in select * from public.dues x where x.society_id = r.society_id
                and ((r.kind = 'reminders' and x.period_start = (r.args->>'period_start')::date) or (r.kind = 'reminder_flat' and x.id = (r.args->>'due_id')::uuid))
                and private.due_state(x.id) = 'unpaid' loop
      v_n := v_n + 1;
      if exists (select 1 from public.memberships m join public.profiles pr on pr.id = m.profile_id where m.flat_id = d.flat_id and m.kind = 'owner' and m.status = 'active' and pr.user_id is not null) then
        insert into public.notifications(profile_id, society_id, title, body, link)
        select m.profile_id, r.society_id, 'Maintenance reminder', d.label || ': ' || private.inr(d.amount) || ' due ' || to_char(d.due_on, 'DD Mon YYYY') || '. Pay from the app by UPI or bank transfer.', 'home'
          from public.memberships m where m.flat_id = d.flat_id and m.kind = 'owner' and m.status = 'active';
      else v_off := v_off + 1; end if;
    end loop;
    v_res := jsonb_build_object('flats', v_n, 'on_app', v_n - v_off, 'not_on_app', v_off);
  elsif r.kind = 'match_payments' then
    for x in select * from jsonb_array_elements(r.args->'pairs') loop
      select * into p from public.payments where id = (x->>'payment')::uuid;
      if p.status = 'awaiting_match' and exists (select 1 from public.bank_lines b where b.id = (x->>'line')::uuid and b.payment_id is null and b.amount = p.amount) then
        perform private.match(p.id, (x->>'line')::uuid); v_n := v_n + 1;
      end if;
    end loop;
    v_res := jsonb_build_object('matched', v_n);
  end if;
  update public.office_requests set status = 'done', decided_by = v_me, decided_at = now(), decision_note = left(nullif(trim(p_note), ''), 500), result = v_res where id = r.id;
  perform private.log_event(r.society_id, 'office.confirmed', 'office_request', r.id::text, jsonb_build_object('summary', r.summary, 'result', v_res,
    'prepared_by', private.name_of(r.prepared_by)));
  perform private.notify(r.prepared_by, r.society_id, 'Confirmed', r.summary, 'office');
  return jsonb_build_object('status', 'done', 'result', v_res);
end $$;

create function public.office_list(p_society text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.is_finance(p_society) then raise exception 'The e-office is for the accounts team.'; end if;
  return jsonb_build_object(
    'me', jsonb_build_object('prepares', private.is_accountant(p_society), 'confirms', private.has_post(p_society, 'treasurer')),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'kind', o.kind, 'summary', o.summary, 'amount', o.amount, 'said', o.said, 'status', o.status,
        'prepared_by', private.name_of(o.prepared_by), 'mine', o.prepared_by = private.me(), 'prepared_at', o.prepared_at,
        'decided_by', private.name_of(o.decided_by), 'decided_at', o.decided_at, 'note', o.decision_note, 'result', o.result) order by (o.status = 'pending') desc, o.prepared_at desc)
      from (select * from public.office_requests where society_id = p_society order by (status = 'pending') desc, prepared_at desc limit 30) o), '[]'));
end $$;

/* ---------- demo reset also clears the e-office ---------- */
create or replace function public.demo_reset()
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_staff() and session_user <> 'postgres' then raise exception 'Only the MySociety team can reset the demo.'; end if;
  perform set_config('app.demo_reset', 'on', true);
  delete from public.ledger_entries where demo and reverses is not null;
  delete from public.ledger_entries where demo;
  perform set_config('app.demo_reset', 'off', true);
  delete from public.bank_lines where true;
  delete from public.payments where true;
  delete from public.staff_requests where true;
  delete from public.handover_approvals where true;
  delete from public.handovers where true;
  delete from public.elections where true;
  delete from public.notifications where true;
  delete from public.bill_decisions where demo;
  delete from public.payment_vouchers where true;
  delete from public.office_requests where true;
  update public.works set awarded_quote_id = null where awarded_quote_id is not null;
  delete from public.works where true;
  delete from public.flat_voters where true;
  update public.bills set status = seed_status where status <> seed_status;
  delete from public.committee_posts where source = 'handover';
  update public.committee_posts set active = true, term_end = null where source = 'seed' and not active;
  update public.society_settings set approval_days = 7, new_factor_wait_hours = 0, updated_at = now(), updated_by = null where society_id = 'vv';
  perform private.link_auth_users();
  perform private.log_event('vv', 'demo.reset', 'demo', null, '{}');
  perform private.seed_scenario();
  return jsonb_build_object('ok', true, 'at', now());
end $function$;

revoke all on function private.is_accountant(text), private.due_state(uuid), private.dues_period(text, text), private.flat_id_of(text, text) from public, anon, authenticated;
revoke all on function public.office_ask(text, text, jsonb), public.office_prepare(text, text, jsonb, text), public.office_cancel(uuid),
  public.office_decide(uuid, boolean, text), public.office_list(text) from public, anon;
grant execute on function public.office_ask(text, text, jsonb), public.office_prepare(text, text, jsonb, text), public.office_cancel(uuid),
  public.office_decide(uuid, boolean, text), public.office_list(text) to authenticated;
