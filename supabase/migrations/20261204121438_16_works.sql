-- 16 Works: a society problem from report to the owners' choice of vendor.
-- A resident reports it (typed or spoken, with a photo). The committee records the technician's visit with rough
-- repair and replace costs, which opens the owners' vote. Every vote: one per flat, cast by the flat's nominated
-- voter (the sole owner, or the owner the co-owners name), open 7 days, quorum half of all flats. It closes by
-- itself once one choice has more than half of all flats or every flat has voted; otherwise after 7 days.
-- Vendors quote through one-time links (stored only as hashes): 5 quotes when the chosen estimate is above
-- ₹1,00,000, else 3. Amounts stay sealed until every invited vendor has answered or the deadline passes.
-- The committee shortlists 3 (under ₹1,00,000 all 3 go to the vote); owners pick; the work goes to their choice.
-- An emergency stopgap up to ₹25,000 needs no vote; owners ratify it afterwards. Every step goes in the society log.

create table public.works (
  id uuid primary key default gen_random_uuid(),
  society_id text not null references public.societies(id),
  title text not null check (length(title) between 3 and 120),
  description text not null check (length(description) between 3 and 2000),
  location text check (length(location) <= 120),
  photo_path text check (length(photo_path) <= 300),
  reported_by uuid not null references public.profiles(id),
  reported_at timestamptz not null default now(),
  status text not null default 'reported' check (status in
    ('reported','option_vote','quoting','shortlisting','vendor_vote','awarded','in_progress','completed','closed','cancelled')),
  tech_name text check (length(tech_name) <= 80),
  tech_report text check (length(tech_report) <= 2000),
  inspected_at timestamptz,
  inspected_by uuid references public.profiles(id),
  repair_est bigint check (repair_est > 0),
  replace_est bigint check (replace_est > 0),
  chosen_option text check (chosen_option in ('repair','replace')),
  quotes_required int check (quotes_required in (3, 5)),
  quotes_due_at timestamptz,
  quotes_opened_at timestamptz,
  awarded_quote_id uuid,
  awarded_at timestamptz,
  started_at timestamptz,
  progress_pct int check (progress_pct between 0 and 100),
  progress_note text check (length(progress_note) <= 500),
  completed_at timestamptz,
  cancel_reason text check (length(cancel_reason) <= 500),
  emergency_amount bigint check (emergency_amount between 1 and 25000),
  emergency_vendor text check (length(emergency_vendor) <= 80),
  emergency_note text check (length(emergency_note) <= 500),
  emergency_by uuid references public.profiles(id),
  emergency_at timestamptz,
  demo boolean not null default false,
  updated_at timestamptz not null default now()
);
create index works_society on public.works(society_id, updated_at desc);

create table public.work_polls (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  society_id text not null references public.societies(id),
  kind text not null check (kind in ('option','vendor','ratify')),
  choices text[] not null,
  opened_by uuid references public.profiles(id),          -- null: opened by itself (all quotes in)
  opened_at timestamptz not null default now(),
  closes_at timestamptz not null,
  eligible int not null,                                   -- flats in the society when it opened
  quorum int not null,                                     -- half of them, rounded up
  closed_at timestamptz,
  result text,                                             -- the winning choice, or no_quorum, tie, cancelled
  tally jsonb,
  turnout int
);
create unique index work_polls_one_open on public.work_polls(work_id, kind) where closed_at is null;

create table public.work_votes (
  poll_id uuid not null references public.work_polls(id) on delete cascade,
  flat_id uuid not null references public.flats(id),
  voter_id uuid references public.profiles(id),            -- null: entered for a flat not on the app (demo only)
  choice text not null,
  voted_at timestamptz not null default now(),
  demo boolean not null default false,
  primary key (poll_id, flat_id)
);

create table public.flat_voters (
  flat_id uuid primary key references public.flats(id),
  society_id text not null references public.societies(id),
  profile_id uuid not null references public.profiles(id),
  set_by uuid not null references public.profiles(id),
  set_at timestamptz not null default now()
);

create table public.work_vendor_invites (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  vendor_name text not null check (length(vendor_name) between 2 and 80),
  vendor_phone text check (vendor_phone ~ '^[+]?[0-9]{8,15}$'),
  token_hash text not null unique,
  invited_by uuid not null references public.profiles(id),
  invited_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  demo boolean not null default false
);
create unique index work_vendor_once on public.work_vendor_invites(work_id, lower(vendor_name));

create table public.work_quotes (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  invite_id uuid not null unique references public.work_vendor_invites(id) on delete cascade,
  vendor_name text not null,
  amount bigint not null check (amount between 1 and 100000000),
  warranty_months int not null check (warranty_months between 0 and 120),
  timeline_days int not null check (timeline_days between 1 and 365),
  past_work text check (length(past_work) <= 500),
  note text check (length(note) <= 1000),
  submitted_at timestamptz not null default now(),
  shortlisted boolean not null default false,
  demo boolean not null default false
);
alter table public.works add constraint works_awarded_quote foreign key (awarded_quote_id) references public.work_quotes(id);

-- Read rules: members see their society's works and votes. Quotes, invites, ballots and voters are read only
-- through work_detail, which keeps amounts sealed and ballots secret.
alter table public.works enable row level security;
alter table public.work_polls enable row level security;
alter table public.work_votes enable row level security;
alter table public.flat_voters enable row level security;
alter table public.work_vendor_invites enable row level security;
alter table public.work_quotes enable row level security;
create policy "read works" on public.works for select using (private.can_see(society_id));
create policy "read work polls" on public.work_polls for select using (private.can_see(society_id));

-- Photos of reported problems: members upload to <society>/works/
drop policy "committee uploads; members upload election results" on storage.objects;
create policy "committee uploads; members upload election results and problem photos" on storage.objects for insert
  with check (bucket_id = 'society-docs' and (private.is_committee((storage.foldername(name))[1])
    or (private.is_member((storage.foldername(name))[1]) and (storage.foldername(name))[2] in ('elections', 'works'))));

/* ---------- private helpers ---------- */
create function private.flat_voter(p_flat uuid) returns uuid language sql stable security definer set search_path to '' as $$
  select coalesce(
    (select fv.profile_id from public.flat_voters fv
       join public.memberships m on m.flat_id = fv.flat_id and m.profile_id = fv.profile_id and m.kind = 'owner' and m.status = 'active'
      where fv.flat_id = p_flat limit 1),
    (select (array_agg(m.profile_id))[1] from public.memberships m
      where m.flat_id = p_flat and m.kind = 'owner' and m.status = 'active' having count(*) = 1)) $$;

create function private.my_voter_flats(p_society text) returns setof uuid language sql stable security definer set search_path to '' as $$
  select m.flat_id from public.memberships m
   where m.society_id = p_society and m.profile_id = private.me() and m.kind = 'owner' and m.status = 'active'
     and private.flat_voter(m.flat_id) = private.me() $$;

create function private.notify_owners(soc text, t text, b text, l text) returns void language sql security definer set search_path to '' as $$
  insert into public.notifications(profile_id, society_id, title, body, link)
  select distinct m.profile_id, soc, t, b, l from public.memberships m
   where m.society_id = soc and m.kind = 'owner' and m.status = 'active' $$;

create function private.token_hash(p_token text) returns text language sql immutable set search_path to '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex') $$;

create function private.open_poll(p_work uuid, p_kind text, p_choices text[]) returns uuid
language plpgsql security definer set search_path to '' as $$
declare w public.works; v_n int; v_id uuid;
begin
  select * into w from public.works where id = p_work;
  select count(*) into v_n from public.flats where society_id = w.society_id;
  insert into public.work_polls(work_id, society_id, kind, choices, opened_by, closes_at, eligible, quorum)
  values (w.id, w.society_id, p_kind, p_choices, private.me(), now() + interval '7 days', v_n, ceil(v_n * 0.5)::int)
  returning id into v_id;
  perform private.notify_owners(w.society_id,
    case p_kind when 'option' then 'Vote: repair or replace' when 'vendor' then 'Vote: choose the vendor' else 'Vote: approve the emergency fix' end,
    w.title || '. One vote per flat, open for 7 days.', 'work-' || w.id);
  return v_id;
end $$;

-- Closes a vote when it is decided (one choice has more than half of all flats), every flat has voted, or
-- 7 days have passed; applies the result. Returns the result, or null while it stays open.
create function private.finish_poll(p_poll uuid) returns text
language plpgsql security definer set search_path to '' as $$
declare p public.work_polls; w public.works; r record; i int := 0;
        v_tally jsonb := '{}'; v_named jsonb := '{}'; v_total int := 0; v_lead text; v_lead_n int := 0; v_second int := 0;
        v_res text; v_label text; q public.work_quotes; v_msg text;
begin
  select * into p from public.work_polls where id = p_poll for update;
  if p.closed_at is not null then return p.result; end if;
  for r in select c as choice, (select count(*) from public.work_votes v where v.poll_id = p.id and v.choice = c)::int as n
             from unnest(p.choices) c order by 2 desc, 1 loop
    i := i + 1;
    v_label := case when p.kind = 'vendor' then (select vendor_name from public.work_quotes where id = r.choice::uuid) else r.choice end;
    v_tally := v_tally || jsonb_build_object(r.choice, r.n);
    v_named := v_named || jsonb_build_object(v_label, r.n);
    v_total := v_total + r.n;
    if i = 1 then v_lead := r.choice; v_lead_n := r.n; elsif i = 2 then v_second := r.n; end if;
  end loop;
  if not (v_lead_n * 2 > p.eligible or v_total >= p.eligible or now() >= p.closes_at) then return null; end if;
  v_res := case when v_total < p.quorum then 'no_quorum' when v_lead_n = v_second then 'tie' else v_lead end;
  update public.work_polls set closed_at = now(), result = v_res, tally = v_tally, turnout = v_total where id = p.id;

  select * into w from public.works where id = p.work_id for update;
  if p.kind = 'option' and w.status = 'option_vote' then
    if v_res in ('repair', 'replace') then
      update public.works set chosen_option = v_res, status = 'quoting', updated_at = now(),
        quotes_required = case when (case v_res when 'repair' then w.repair_est else w.replace_est end) > 100000 then 5 else 3 end
       where id = w.id;
      v_msg := 'Owners chose to ' || v_res || '. The committee will now ask vendors for quotes.';
    else
      update public.works set status = 'reported', updated_at = now() where id = w.id;
    end if;
  elsif p.kind = 'vendor' and w.status = 'vendor_vote' then
    if v_res not in ('no_quorum', 'tie') then
      select * into q from public.work_quotes where id = v_res::uuid;
      update public.works set awarded_quote_id = q.id, awarded_at = now(), status = 'awarded', updated_at = now() where id = w.id;
      v_msg := 'Work goes to ' || q.vendor_name || ' at ' || private.inr(q.amount) || ', the owners'' choice.';
    else
      update public.works set status = 'shortlisting', updated_at = now() where id = w.id;
    end if;
  elsif p.kind = 'ratify' then
    v_msg := case v_res when 'ratify' then 'Owners approved the emergency fix.' when 'reject' then 'Owners did not approve the emergency fix. It goes to the general body.' end;
  end if;
  v_msg := coalesce(v_msg, case v_res when 'no_quorum' then 'No decision: fewer than half the flats voted. The committee can hold the vote again.'
                                      else 'No decision: the vote was tied. The committee can hold the vote again.' end);
  perform private.log_event(w.society_id, 'work.vote_closed', 'work', w.id::text,
    jsonb_strip_nulls(jsonb_build_object('vote', p.kind, 'result', case when p.kind = 'vendor' and q.id is not null then q.vendor_name else v_res end,
      'amount', q.amount, 'tally', v_named, 'turnout', v_total, 'quorum', p.quorum, 'flats', p.eligible)));
  perform private.notify_owners(w.society_id, 'Vote result: ' || w.title, v_msg, 'work-' || w.id);
  return v_res;
end $$;

-- Marks the shortlist and opens the owners' vendor vote.
create function private.shortlist_now(p_work uuid, p_ids uuid[], p_reason text) returns uuid
language plpgsql security definer set search_path to '' as $$
declare w public.works; v_poll uuid;
begin
  select * into w from public.works where id = p_work for update;
  update public.work_quotes set shortlisted = (id = any(p_ids)) where work_id = w.id;
  update public.works set status = 'vendor_vote', updated_at = now() where id = w.id;
  v_poll := private.open_poll(w.id, 'vendor', (select array_agg(q.id::text order by q.amount) from public.work_quotes q where q.id = any(p_ids)));
  perform private.log_event(w.society_id, 'work.shortlisted', 'work', w.id::text, jsonb_strip_nulls(jsonb_build_object(
    'quotes', (select jsonb_agg(jsonb_build_object('vendor', q.vendor_name, 'amount', q.amount, 'warranty_months', q.warranty_months,
                 'timeline_days', q.timeline_days) order by q.amount) from public.work_quotes q where q.id = any(p_ids)),
    'reason', nullif(trim(p_reason), ''))));
  return v_poll;
end $$;

-- Unseals the quotes: every amount goes in the society log. Under ₹1,00,000 with exactly 3 quotes, all 3 go to the vote.
create function private.open_quotes_now(p_work uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare w public.works; v_n int;
begin
  select * into w from public.works where id = p_work for update;
  update public.works set quotes_opened_at = now(), status = 'shortlisting', updated_at = now() where id = w.id;
  select count(*) into v_n from public.work_quotes where work_id = w.id;
  perform private.log_event(w.society_id, 'work.quotes_opened', 'work', w.id::text, jsonb_build_object(
    'quotes', (select jsonb_agg(jsonb_build_object('vendor', q.vendor_name, 'amount', q.amount, 'warranty_months', q.warranty_months,
                 'timeline_days', q.timeline_days) order by q.amount) from public.work_quotes q where q.work_id = w.id)));
  if w.quotes_required = 3 and v_n = 3 then
    perform private.shortlist_now(w.id, (select array_agg(id) from public.work_quotes where work_id = w.id),
      'Estimate under ₹1,00,000: all 3 quotes go to the vote.');
  else
    perform private.notify_committee(w.society_id, 'Quotes opened: ' || w.title, v_n || ' quotes are open. Shortlist 3 for the owners'' vote.', 'work-' || w.id);
  end if;
end $$;

create function private.after_quote(p_work uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare w public.works; v_inv int; v_ans int; v_q int;
begin
  select * into w from public.works where id = p_work for update;
  if w.status <> 'quoting' or w.quotes_opened_at is not null then return; end if;
  select count(*), count(used_at) into v_inv, v_ans from public.work_vendor_invites where work_id = w.id;
  select count(*) into v_q from public.work_quotes where work_id = w.id;
  if v_ans = v_inv and v_q >= w.quotes_required then perform private.open_quotes_now(w.id); end if;
end $$;

create function private.work_locked(p_work uuid) returns public.works
language plpgsql security definer set search_path to '' as $$
declare w public.works;
begin
  select * into w from public.works where id = p_work for update;
  if not found or not private.can_see(w.society_id) then raise exception 'Work not found.'; end if;
  return w;
end $$;

/* ---------- actions ---------- */
create function public.report_issue(p_society text, p_title text, p_description text default null, p_location text default null, p_photo_path text default null)
returns uuid language plpgsql security definer set search_path to '' as $$
declare v_me uuid := private.me(); v_id uuid; v_title text := trim(coalesce(p_title, ''));
begin
  if v_me is null or not private.is_member(p_society) then raise exception 'Only members of this society can report a problem.'; end if;
  if length(v_title) < 3 then raise exception 'Say in a few words what the problem is.'; end if;
  if p_photo_path is not null and (left(p_photo_path, length(p_society) + 7) <> p_society || '/works/' or p_photo_path !~ '^[a-z0-9-]+/works/[A-Za-z0-9._-]+$') then
    raise exception 'The photo must be in this society''s works folder.';
  end if;
  insert into public.works(society_id, title, description, location, photo_path, reported_by, demo)
  values (p_society, left(v_title, 120), left(coalesce(nullif(trim(p_description), ''), v_title), 2000), left(nullif(trim(p_location), ''), 120), p_photo_path, v_me,
          coalesce((select s.demo from public.societies s where s.id = p_society), false))
  returning id into v_id;
  perform private.log_event(p_society, 'work.reported', 'work', v_id::text,
    jsonb_strip_nulls(jsonb_build_object('title', left(v_title, 120), 'location', nullif(trim(p_location), ''), 'photo', p_photo_path is not null)));
  perform private.notify_committee(p_society, 'Problem reported', left(v_title, 120) || ' (' || private.name_of(v_me) || ')', 'work-' || v_id);
  return v_id;
end $$;

create function public.record_inspection(p_work uuid, p_tech_name text, p_report text, p_repair_est bigint, p_replace_est bigint)
returns uuid language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work); v_poll uuid;
begin
  if not private.is_committee(w.society_id) then raise exception 'Only the committee records the technician''s visit.'; end if;
  if w.status <> 'reported' then raise exception 'The technician''s visit is already recorded and the vote has started.'; end if;
  if length(trim(coalesce(p_tech_name, ''))) < 2 or length(trim(coalesce(p_report, ''))) < 3 then raise exception 'Enter the technician''s name and what they found.'; end if;
  if coalesce(p_repair_est, 0) <= 0 or coalesce(p_replace_est, 0) <= 0 then raise exception 'Enter rough costs for both repair and replacement.'; end if;
  update public.works set tech_name = left(trim(p_tech_name), 80), tech_report = left(trim(p_report), 2000), repair_est = p_repair_est,
         replace_est = p_replace_est, inspected_at = now(), inspected_by = private.me(), status = 'option_vote', updated_at = now()
   where id = w.id;
  v_poll := private.open_poll(w.id, 'option', array['repair', 'replace']);
  perform private.log_event(w.society_id, 'work.inspected', 'work', w.id::text, jsonb_build_object('technician', left(trim(p_tech_name), 80),
    'repair_estimate', p_repair_est, 'replace_estimate', p_replace_est, 'vote', 'repair or replace, 7 days, one vote per flat'));
  return v_poll;
end $$;

create function public.emergency_fix(p_work uuid, p_amount bigint, p_vendor text, p_note text)
returns uuid language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work); v_poll uuid;
begin
  if not private.is_committee(w.society_id) then raise exception 'Only the committee can approve an emergency fix.'; end if;
  if w.status in ('completed', 'closed', 'cancelled') then raise exception 'This work is finished.'; end if;
  if w.emergency_at is not null then raise exception 'An emergency fix is already recorded for this work.'; end if;
  if coalesce(p_amount, 0) <= 0 or p_amount > 25000 then raise exception 'An emergency fix without a vote is limited to ₹25,000. Above that, owners vote first.'; end if;
  if length(trim(coalesce(p_vendor, ''))) < 2 or length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Enter who does the fix and what it is.'; end if;
  update public.works set emergency_amount = p_amount, emergency_vendor = left(trim(p_vendor), 80), emergency_note = left(trim(p_note), 500),
         emergency_by = private.me(), emergency_at = now(), updated_at = now() where id = w.id;
  v_poll := private.open_poll(w.id, 'ratify', array['ratify', 'reject']);
  perform private.log_event(w.society_id, 'work.emergency_fix', 'work', w.id::text, jsonb_build_object('amount', p_amount,
    'vendor', left(trim(p_vendor), 80), 'note', left(trim(p_note), 500), 'ratification', 'owners vote within 7 days'));
  return v_poll;
end $$;

create function public.set_flat_voter(p_flat uuid, p_profile uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_me uuid := private.me(); f public.flats;
begin
  select * into f from public.flats where id = p_flat;
  if not found or v_me is null or not exists (select 1 from public.memberships m where m.flat_id = p_flat and m.profile_id = v_me and m.kind = 'owner' and m.status = 'active') then
    raise exception 'Only an owner of this flat can name its voter.';
  end if;
  if not exists (select 1 from public.memberships m where m.flat_id = p_flat and m.profile_id = p_profile and m.kind = 'owner' and m.status = 'active') then
    raise exception 'The voter must be an owner of this flat.';
  end if;
  insert into public.flat_voters(flat_id, society_id, profile_id, set_by) values (p_flat, f.society_id, p_profile, v_me)
  on conflict (flat_id) do update set profile_id = excluded.profile_id, set_by = excluded.set_by, set_at = now();
  perform private.log_event(f.society_id, 'flat.voter_named', 'flat', f.flat_no, jsonb_build_object('voter', private.name_of(p_profile)));
  return jsonb_build_object('ok', true);
end $$;

create function public.cast_flat_vote(p_poll uuid, p_flat uuid, p_choice text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare p public.work_polls; v_me uuid := private.me(); v_res text;
begin
  select * into p from public.work_polls where id = p_poll for update;
  if not found or not private.can_see(p.society_id) then raise exception 'Vote not found.'; end if;
  if p.closed_at is not null or now() >= p.closes_at then raise exception 'This vote has closed.'; end if;
  if not exists (select 1 from public.flats f where f.id = p_flat and f.society_id = p.society_id) then raise exception 'Flat not found.'; end if;
  if v_me is null or private.flat_voter(p_flat) is distinct from v_me then raise exception 'Only the flat''s nominated voter can vote for it.'; end if;
  if not (p_choice = any(p.choices)) then raise exception 'Choose one of the options on the ballot.'; end if;
  insert into public.work_votes(poll_id, flat_id, voter_id, choice) values (p.id, p_flat, v_me, p_choice) on conflict do nothing;
  if not found then raise exception 'This flat has already voted.'; end if;
  -- the log records that the flat voted, not how: ballots stay secret, the tally is logged when the vote closes
  perform private.log_event(p.society_id, 'work.voted', 'work', p.work_id::text,
    jsonb_build_object('vote', p.kind, 'flat', (select f.flat_no from public.flats f where f.id = p_flat)));
  v_res := private.finish_poll(p.id);
  return jsonb_build_object('ok', true, 'closed', v_res is not null, 'result', v_res);
end $$;

create function public.close_poll(p_poll uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare p public.work_polls; v_res text;
begin
  select * into p from public.work_polls where id = p_poll;
  if not found or not private.is_member(p.society_id) then raise exception 'Vote not found.'; end if;
  v_res := private.finish_poll(p.id);
  if v_res is null then
    raise exception 'This vote is open until %. It closes early only once one choice has more than half of all flats.',
      to_char(p.closes_at at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM');
  end if;
  return jsonb_build_object('result', v_res);
end $$;

create function public.invite_vendors(p_work uuid, p_vendors jsonb, p_days int default 7)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work); v jsonb; v_tok text; v_name text; v_phone text; v_due timestamptz; v_out jsonb := '[]';
begin
  if not private.is_committee(w.society_id) then raise exception 'Only the committee invites vendors.'; end if;
  if w.status <> 'quoting' or w.quotes_opened_at is not null then raise exception 'Vendors are invited after the owners choose repair or replace, before the quotes are opened.'; end if;
  if jsonb_typeof(p_vendors) is distinct from 'array' or jsonb_array_length(p_vendors) = 0 then raise exception 'Add at least one vendor.'; end if;
  if coalesce(p_days, 0) not between 1 and 30 then raise exception 'Give vendors between 1 and 30 days.'; end if;
  if (select count(*) from public.work_vendor_invites where work_id = w.id) + jsonb_array_length(p_vendors) > 10 then raise exception 'At most 10 vendors per work.'; end if;
  v_due := greatest(coalesce(w.quotes_due_at, now()), now() + make_interval(days => p_days));
  update public.works set quotes_due_at = v_due, updated_at = now() where id = w.id;
  update public.work_vendor_invites set expires_at = v_due where work_id = w.id and used_at is null;
  for v in select * from jsonb_array_elements(p_vendors) loop
    v_name := trim(coalesce(v->>'name', ''));
    v_phone := nullif(regexp_replace(coalesce(v->>'phone', ''), '[^0-9+]', '', 'g'), '');
    if length(v_name) < 2 then raise exception 'Enter each vendor''s name.'; end if;
    if v_phone is not null and v_phone !~ '^[+]?[0-9]{8,15}$' then raise exception 'Check the phone number for %.', v_name; end if;
    if exists (select 1 from public.work_vendor_invites i where i.work_id = w.id and lower(i.vendor_name) = lower(v_name)) then
      raise exception '% is already invited for this work.', v_name;
    end if;
    v_tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.work_vendor_invites(work_id, vendor_name, vendor_phone, token_hash, invited_by, expires_at, demo)
    values (w.id, left(v_name, 80), v_phone, private.token_hash(v_tok), private.me(), v_due, w.demo);
    v_out := v_out || jsonb_build_array(jsonb_build_object('name', left(v_name, 80), 'phone', v_phone, 'token', v_tok));
  end loop;
  perform private.log_event(w.society_id, 'work.vendors_invited', 'work', w.id::text, jsonb_build_object(
    'vendors', (select jsonb_agg(x->>'name') from jsonb_array_elements(v_out) x), 'quotes_needed', w.quotes_required, 'due', v_due));
  return jsonb_build_object('due', v_due, 'links', v_out);
end $$;

-- A new link for a vendor who lost theirs; the old one stops working.
create function public.reissue_vendor_link(p_invite uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare i public.work_vendor_invites; w public.works; v_tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select * into i from public.work_vendor_invites where id = p_invite for update;
  if not found then raise exception 'Invite not found.'; end if;
  w := private.work_locked(i.work_id);
  if not private.is_committee(w.society_id) then raise exception 'Only the committee invites vendors.'; end if;
  if i.used_at is not null or w.status <> 'quoting' or w.quotes_opened_at is not null then raise exception 'This vendor can no longer quote.'; end if;
  update public.work_vendor_invites set token_hash = private.token_hash(v_tok) where id = i.id;
  perform private.log_event(w.society_id, 'work.vendor_link_reissued', 'work', w.id::text, jsonb_build_object('vendor', i.vendor_name));
  return jsonb_build_object('name', i.vendor_name, 'phone', i.vendor_phone, 'token', v_tok);
end $$;

-- Vendor quote page (signed out): what the link is for. Any problem gives the same message.
create function public.quote_invite(p_token text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare i public.work_vendor_invites; w public.works;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'This link is not valid or has expired.'; end if;
  select * into i from public.work_vendor_invites where token_hash = private.token_hash(p_token);
  if not found then raise exception 'This link is not valid or has expired.'; end if;
  select * into w from public.works where id = i.work_id;
  if i.used_at is null and (i.expires_at < now() or w.status <> 'quoting' or w.quotes_opened_at is not null) then
    raise exception 'This link is not valid or has expired.';
  end if;
  return jsonb_build_object('society', (select s.name from public.societies s where s.id = w.society_id), 'title', w.title,
    'description', w.description, 'location', w.location, 'option', w.chosen_option, 'tech_report', w.tech_report,
    'vendor', i.vendor_name, 'due', i.expires_at, 'submitted', i.used_at is not null, 'submitted_at', i.used_at);
end $$;

create function public.submit_quote(p_token text, p_amount bigint, p_warranty_months int, p_timeline_days int, p_past_work text default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare i public.work_vendor_invites; w public.works; v_n int;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'This link is not valid or has expired.'; end if;
  select * into i from public.work_vendor_invites where token_hash = private.token_hash(p_token) for update;
  if not found then raise exception 'This link is not valid or has expired.'; end if;
  if i.used_at is not null then raise exception 'A quote has already been sent from this link.'; end if;
  select * into w from public.works where id = i.work_id for update;
  if i.expires_at < now() or w.status <> 'quoting' or w.quotes_opened_at is not null then raise exception 'This link is not valid or has expired.'; end if;
  if coalesce(p_amount, 0) not between 1 and 100000000 then raise exception 'Enter the total amount in rupees.'; end if;
  if coalesce(p_warranty_months, -1) not between 0 and 120 then raise exception 'Enter the warranty in months (0 to 120).'; end if;
  if coalesce(p_timeline_days, 0) not between 1 and 365 then raise exception 'Enter how many days the work takes (1 to 365).'; end if;
  insert into public.work_quotes(work_id, invite_id, vendor_name, amount, warranty_months, timeline_days, past_work, note, demo)
  values (w.id, i.id, i.vendor_name, p_amount, p_warranty_months, p_timeline_days, left(nullif(trim(p_past_work), ''), 500), left(nullif(trim(p_note), ''), 1000), w.demo);
  update public.work_vendor_invites set used_at = now() where id = i.id;
  select count(*) into v_n from public.work_quotes where work_id = w.id;
  -- sealed: the log and the committee see that a quote came in, not its amount
  perform private.log_event(w.society_id, 'work.quote_received', 'work', w.id::text, jsonb_build_object('vendor', i.vendor_name, 'quotes_in', v_n, 'quotes_needed', w.quotes_required));
  perform private.notify_committee(w.society_id, 'Sealed quote received', i.vendor_name || ' quoted for ' || w.title || ' (' || v_n || ' of ' || w.quotes_required || ').', 'work-' || w.id);
  perform private.after_quote(w.id);
  return jsonb_build_object('ok', true);
end $$;

create function public.open_quotes(p_work uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work); v_q int; v_inv int; v_ans int;
begin
  if not private.is_committee(w.society_id) then raise exception 'Only the committee opens the quotes.'; end if;
  if w.status <> 'quoting' or w.quotes_opened_at is not null then raise exception 'There are no sealed quotes to open.'; end if;
  select count(*) into v_q from public.work_quotes where work_id = w.id;
  select count(*), count(used_at) into v_inv, v_ans from public.work_vendor_invites where work_id = w.id;
  if v_q < w.quotes_required then raise exception 'Only % of % quotes are in. Invite more vendors or wait.', v_q, w.quotes_required; end if;
  if now() < w.quotes_due_at and v_ans < v_inv then
    raise exception 'Quotes stay sealed until % or until every invited vendor has answered.', to_char(w.quotes_due_at at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM');
  end if;
  perform private.open_quotes_now(w.id);
  return jsonb_build_object('status', (select status from public.works where id = w.id));
end $$;

create function public.shortlist_quotes(p_work uuid, p_quote_ids uuid[], p_reason text default null)
returns uuid language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work); v_ids uuid[]; v_all int;
begin
  if not private.is_committee(w.society_id) then raise exception 'Only the committee shortlists quotes.'; end if;
  if w.status <> 'shortlisting' then raise exception 'There is nothing to shortlist now.'; end if;
  select array_agg(distinct q.id) into v_ids from public.work_quotes q where q.work_id = w.id and q.id = any(p_quote_ids);
  if coalesce(cardinality(v_ids), 0) <> 3 then raise exception 'Choose exactly 3 quotes for the owners'' vote.'; end if;
  select count(*) into v_all from public.work_quotes where work_id = w.id;
  if v_all > 3 and length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Say in a line why these three.'; end if;
  return private.shortlist_now(w.id, v_ids, left(p_reason, 500));
end $$;

create function public.work_progress(p_work uuid, p_step text, p_pct int default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work); q public.work_quotes;
begin
  if not private.is_committee(w.society_id) then raise exception 'Only the committee updates the work.'; end if;
  select * into q from public.work_quotes where id = w.awarded_quote_id;
  if p_step = 'start' and w.status = 'awarded' then
    update public.works set status = 'in_progress', started_at = now(), progress_pct = 0, progress_note = left(nullif(trim(p_note), ''), 500), updated_at = now() where id = w.id;
    perform private.notify_owners(w.society_id, 'Work started: ' || w.title, q.vendor_name || ' has started. Expected in ' || q.timeline_days || ' days.', 'work-' || w.id);
  elsif p_step = 'update' and w.status = 'in_progress' then
    if coalesce(p_pct, -1) not between 0 and 99 then raise exception 'Enter how far along it is (0 to 99 per cent).'; end if;
    update public.works set progress_pct = p_pct, progress_note = left(nullif(trim(p_note), ''), 500), updated_at = now() where id = w.id;
  elsif p_step = 'complete' and w.status = 'in_progress' then
    update public.works set status = 'completed', progress_pct = 100, completed_at = now(), progress_note = left(nullif(trim(p_note), ''), 500), updated_at = now() where id = w.id;
    perform private.notify_owners(w.society_id, 'Work completed: ' || w.title, q.vendor_name || ' has finished. Payment goes through the accounts team.', 'work-' || w.id);
    perform private.notify_finance(w.society_id, 'Prepare payment: ' || w.title, q.vendor_name || ', ' || private.inr(q.amount) || ', as quoted and voted.', 'work-' || w.id);
  else
    raise exception 'That step does not fit where this work is now.';
  end if;
  perform private.log_event(w.society_id, 'work.' || p_step, 'work', w.id::text, jsonb_strip_nulls(jsonb_build_object('vendor', q.vendor_name,
    'progress', case p_step when 'complete' then 100 when 'start' then 0 else p_pct end, 'note', nullif(trim(p_note), ''))));
  return jsonb_build_object('status', (select status from public.works where id = w.id));
end $$;

create function public.cancel_work(p_work uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work);
begin
  if not private.is_committee(w.society_id) then raise exception 'Only the committee can cancel a work.'; end if;
  if w.status in ('completed', 'closed', 'cancelled') then raise exception 'This work is finished.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Say in a line why it is cancelled.'; end if;
  update public.work_polls set closed_at = now(), result = 'cancelled' where work_id = w.id and closed_at is null;
  update public.works set status = 'cancelled', cancel_reason = left(trim(p_reason), 500), updated_at = now() where id = w.id;
  perform private.log_event(w.society_id, 'work.cancelled', 'work', w.id::text, jsonb_build_object('reason', left(trim(p_reason), 500)));
  perform private.notify_owners(w.society_id, 'Work cancelled: ' || w.title, left(trim(p_reason), 200), 'work-' || w.id);
  return jsonb_build_object('status', 'cancelled');
end $$;

/* ---------- reading ---------- */
create function public.works_list(p_society text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.can_see(p_society) then raise exception 'Not allowed.'; end if;
  return coalesce((select jsonb_agg(x order by x->>'updated_at' desc) from (
    select jsonb_build_object('id', w.id, 'title', w.title, 'status', w.status, 'location', w.location, 'reported_at', w.reported_at,
      'updated_at', w.updated_at, 'reporter', private.name_of(w.reported_by), 'emergency_amount', w.emergency_amount, 'demo', w.demo,
      'polls', (select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'closes_at', p.closes_at, 'quorum', p.quorum,
          'turnout', (select count(*) from public.work_votes v where v.poll_id = p.id),
          'to_vote', (select count(*) from private.my_voter_flats(w.society_id) mf where not exists
                       (select 1 from public.work_votes v where v.poll_id = p.id and v.flat_id = mf))))
        from public.work_polls p where p.work_id = w.id and p.closed_at is null)) x
    from public.works w where w.society_id = p_society) t), '[]');
end $$;

create function public.work_detail(p_work uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare w public.works; v_com boolean;
begin
  select * into w from public.works where id = p_work;
  if not found or not private.can_see(w.society_id) then raise exception 'Work not found.'; end if;
  v_com := private.is_committee(w.society_id);
  return jsonb_build_object(
    'work', to_jsonb(w) || jsonb_build_object('reporter', private.name_of(w.reported_by), 'inspector', private.name_of(w.inspected_by),
                                              'emergency_by_name', private.name_of(w.emergency_by)),
    'can', jsonb_build_object('committee', v_com, 'member', private.is_member(w.society_id), 'staff', private.is_staff(),
                              'demo', coalesce((select s.demo from public.societies s where s.id = w.society_id), false)),
    'polls', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'choices', p.choices, 'opened_at', p.opened_at,
        'closes_at', p.closes_at, 'closed_at', p.closed_at, 'result', p.result, 'eligible', p.eligible, 'quorum', p.quorum,
        'turnout', (select count(*) from public.work_votes v where v.poll_id = p.id),
        'tally', p.tally,     -- null until the vote closes: no running score
        'mine', (select coalesce(jsonb_agg(jsonb_build_object('flat_id', f.id, 'flat', f.flat_no, 'choice', v.choice) order by f.flat_no), '[]')
                   from private.my_voter_flats(w.society_id) mf join public.flats f on f.id = mf
                   left join public.work_votes v on v.poll_id = p.id and v.flat_id = f.id)
      ) order by p.opened_at) from public.work_polls p where p.work_id = w.id), '[]'),
    'invited', (select count(*) from public.work_vendor_invites where work_id = w.id),
    'quotes_in', (select count(*) from public.work_quotes where work_id = w.id),
    'invites', case when v_com then (select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.vendor_name, 'phone', i.vendor_phone,
        'invited_at', i.invited_at, 'expires_at', i.expires_at, 'answered', i.used_at is not null) order by i.invited_at)
      from public.work_vendor_invites i where i.work_id = w.id) end,
    'quotes', case when w.quotes_opened_at is not null then (select jsonb_agg(jsonb_build_object('id', q.id, 'vendor', q.vendor_name,
        'amount', q.amount, 'warranty_months', q.warranty_months, 'timeline_days', q.timeline_days, 'past_work', q.past_work, 'note', q.note,
        'shortlisted', q.shortlisted, 'submitted_at', q.submitted_at) order by q.amount) from public.work_quotes q where q.work_id = w.id) end);
end $$;

/* ---------- demo society only: stand in for people who are not on the app ---------- */
create function private.demo_guard(p_society text) returns void language plpgsql stable security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.societies s where s.id = p_society and s.demo) then raise exception 'This works only in the demo society.'; end if;
  if not (private.is_committee(p_society) or private.is_staff()) then raise exception 'Only the committee or the MySociety team can do this.'; end if;
end $$;

-- Enters votes for flats whose owners are not on the app, until three in four flats have voted; about three in
-- four of those go to p_lean. Flats with an owner on the app are left for that owner.
create function public.demo_fill_flat_votes(p_poll uuid, p_lean text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare p public.work_polls; v_lean text; v_other text[]; v_target int; v_n int := 0; f record; v_res text;
begin
  select * into p from public.work_polls where id = p_poll for update;
  if not found or not private.can_see(p.society_id) then raise exception 'Vote not found.'; end if;
  perform private.demo_guard(p.society_id);
  if p.closed_at is not null then raise exception 'This vote has closed.'; end if;
  v_lean := coalesce(p_lean, p.choices[1]);
  if not (v_lean = any(p.choices)) then raise exception 'Choose one of the options on the ballot.'; end if;
  v_other := array_remove(p.choices, v_lean);
  v_target := ceil(p.eligible * 0.75)::int - (select count(*) from public.work_votes where poll_id = p.id)::int;
  for f in select fl.id, abs(hashtext(fl.id::text || p.id::text)::bigint) as h from public.flats fl
            where fl.society_id = p.society_id
              and not exists (select 1 from public.work_votes v where v.poll_id = p.id and v.flat_id = fl.id)
              and not exists (select 1 from public.memberships m join public.profiles pr on pr.id = m.profile_id
                               where m.flat_id = fl.id and m.kind = 'owner' and m.status = 'active' and pr.user_id is not null)
            order by 2 limit greatest(v_target, 0) loop
    insert into public.work_votes(poll_id, flat_id, voter_id, choice, demo)
    values (p.id, f.id, null, case when f.h % 100 < 76 or cardinality(v_other) = 0 then v_lean
                                   else v_other[1 + ((f.h / 100) % cardinality(v_other))::int] end, true);
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'Enough flats have voted already.'; end if;
  perform private.log_event(p.society_id, 'work.demo_votes', 'work', p.work_id::text, jsonb_build_object('vote', p.kind, 'flats', v_n,
    'note', 'Demo: votes entered for flats whose owners are not on the app', 'entered_by', private.name_of(private.me())));
  v_res := private.finish_poll(p.id);
  return jsonb_build_object('filled', v_n, 'closed', v_res is not null, 'result', v_res);
end $$;

-- Sample sealed quotes from every invited vendor who has not answered (88% to 122% of the chosen estimate).
create function public.demo_fill_quotes(p_work uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare w public.works := private.work_locked(p_work); i record; v_est bigint; v_h bigint; v_n int := 0;
begin
  perform private.demo_guard(w.society_id);
  if w.status <> 'quoting' or w.quotes_opened_at is not null then raise exception 'This work is not collecting quotes.'; end if;
  if (select count(*) from public.work_vendor_invites where work_id = w.id) < w.quotes_required then
    raise exception 'Invite at least % vendors first.', w.quotes_required;
  end if;
  v_est := case w.chosen_option when 'repair' then w.repair_est else w.replace_est end;
  for i in select * from public.work_vendor_invites where work_id = w.id and used_at is null order by invited_at, vendor_name loop
    v_h := abs(hashtext(i.id::text)::bigint);
    insert into public.work_quotes(work_id, invite_id, vendor_name, amount, warranty_months, timeline_days, past_work, demo)
    values (w.id, i.id, i.vendor_name, greatest(100, round(v_est * (88 + v_h % 35) / 10000.0) * 100)::bigint,
            (array[6, 12, 12, 18, 24, 36])[1 + (v_h % 6)::int], 3 + (v_h % 12)::int,
            (array['Sewage treatment plants at 4 apartment blocks since 2019', 'Plumbing and pump work for 12 societies in the area',
                   'Maintains STPs at two IT parks; 24-hour call-out', 'New firm; references from 3 recent jobs on request',
                   'Pipeline and valve work for the city water board'])[1 + (v_h % 5)::int], true);
    update public.work_vendor_invites set used_at = now() where id = i.id;
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'Every invited vendor has already quoted.'; end if;
  perform private.log_event(w.society_id, 'work.demo_quotes', 'work', w.id::text, jsonb_build_object('quotes', v_n,
    'note', 'Demo: sample sealed quotes entered for the invited vendors', 'entered_by', private.name_of(private.me())));
  perform private.after_quote(w.id);
  return jsonb_build_object('filled', v_n, 'status', (select status from public.works where id = w.id));
end $$;

/* ---------- demo reset also clears works ---------- */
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

/* ---------- who may call what ---------- */
revoke all on function private.flat_voter(uuid), private.my_voter_flats(text), private.notify_owners(text, text, text, text),
  private.token_hash(text), private.open_poll(uuid, text, text[]), private.finish_poll(uuid), private.shortlist_now(uuid, uuid[], text),
  private.open_quotes_now(uuid), private.after_quote(uuid), private.work_locked(uuid), private.demo_guard(text)
  from public, anon, authenticated;
revoke all on function public.report_issue(text, text, text, text, text), public.record_inspection(uuid, text, text, bigint, bigint),
  public.emergency_fix(uuid, bigint, text, text), public.set_flat_voter(uuid, uuid), public.cast_flat_vote(uuid, uuid, text),
  public.close_poll(uuid), public.invite_vendors(uuid, jsonb, int), public.reissue_vendor_link(uuid), public.open_quotes(uuid),
  public.shortlist_quotes(uuid, uuid[], text), public.work_progress(uuid, text, int, text), public.cancel_work(uuid, text),
  public.works_list(text), public.work_detail(uuid), public.demo_fill_flat_votes(uuid, text), public.demo_fill_quotes(uuid),
  public.quote_invite(text), public.submit_quote(text, bigint, int, int, text, text)
  from public, anon;
grant execute on function public.report_issue(text, text, text, text, text), public.record_inspection(uuid, text, text, bigint, bigint),
  public.emergency_fix(uuid, bigint, text, text), public.set_flat_voter(uuid, uuid), public.cast_flat_vote(uuid, uuid, text),
  public.close_poll(uuid), public.invite_vendors(uuid, jsonb, int), public.reissue_vendor_link(uuid), public.open_quotes(uuid),
  public.shortlist_quotes(uuid, uuid[], text), public.work_progress(uuid, text, int, text), public.cancel_work(uuid, text),
  public.works_list(text), public.work_detail(uuid), public.demo_fill_flat_votes(uuid, text), public.demo_fill_quotes(uuid),
  public.quote_invite(text), public.submit_quote(text, bigint, int, int, text, text)
  to authenticated;
-- vendors are not members: their one-time link is the key
grant execute on function public.quote_invite(text), public.submit_quote(text, bigint, int, int, text, text) to anon;
