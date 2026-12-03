-- 12_handover_votes
-- Asked by Aditya (3 Dec 2026): the handover starts from step zero and runs as a committee vote.
--  0. After the election, a sitting committee member (usually the outgoing one) records the result. The Handovers page
--     then shows while posts change hands.
--  1. The outgoing holder of each post that changes presses Start handover. Every other sitting committee member is
--     told to vote: approve, or reject with a reason.
--  2. Once every vote is in (or the deadline passes) the round closes. All approved: ready, and the outgoing holder
--     hands over with the person check and a fingerprint, as before. Any rejection or missing vote: the handover goes
--     back to the outgoing holder ("rejected"), MySociety is told, and nothing moves until a new round is approved.
--     The outgoing holder starts a new round (saying what was fixed) or changes the person.
-- A rejection no longer sends the handover straight to MySociety. MySociety (two people) can still resolve or cancel.
-- If the outgoing holder isn't on the app, the incoming person may start the handover and its new rounds;
-- the hand over itself then needs two MySociety team members, as before.
-- Also: a demo-only helper for MySociety to enter the votes of committee members who aren't on the app.

alter table public.societies add column if not exists demo boolean not null default false;
update public.societies set demo = true where id = 'vv';

alter table public.handovers drop constraint handovers_status_check;
alter table public.handovers add constraint handovers_status_check
  check (status in ('awaiting_approvals', 'ready', 'rejected', 'escalated', 'completed', 'cancelled'));
alter table public.handovers add column if not exists round int not null default 1;
alter table public.handovers add column if not exists last_round jsonb;
alter table public.handovers add column if not exists round_note text;
alter table public.handovers add constraint handovers_round_note_len check (round_note is null or length(round_note) <= 700);

drop index if exists public.handover_one_open;
create unique index handover_one_open on public.handovers (society_id, post)
  where status in ('awaiting_approvals', 'ready', 'rejected', 'escalated');

-- Who may start a handover (and its new rounds): the outgoing holder; or the incoming person if the holder isn't on the app
create or replace function private.may_start(p_from uuid, p_to uuid, p_me uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_me is not null and (p_me = p_from or (p_me = p_to and not exists (select 1 from public.profiles p where p.id = p_from and p.user_id is not null)))
$$;

-- Ready to hand over: the outgoing holder is told the result (all approved, or MySociety resolved it)
create or replace function private.make_ready(h uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.handovers; v_yes int; v_all int;
begin
  update public.handovers set status = 'ready', ready_at = now() where id = h returning * into r;
  select count(*) filter (where decision = 'approve'), count(*) into v_yes, v_all from public.handover_approvals where handover_id = h;
  perform private.log_event(r.society_id, 'handover.ready', 'handover', h::text,
    jsonb_build_object('post', r.post, 'from', private.name_of(r.from_profile), 'round', r.round, 'approved', v_yes, 'voters', v_all));
  perform private.notify(r.from_profile, r.society_id, 'Hand over the ' || private.post_label(r.post) || ' post',
    case when v_all = 0 then 'No other committee member needs to vote.' when v_yes = v_all then 'All ' || v_all || ' committee members approved.'
         else 'MySociety resolved it.' end || ' Open the handover, check the person and confirm with your fingerprint.', 'handover-' || h);
  perform private.notify(r.to_profile, r.society_id, 'Everyone approved your handover',
    private.name_of(r.from_profile) || ' hands the post over next. You''ll be told the moment it''s done.', 'handover-' || h);
end $$;

-- Closes the round once every vote is in, or the deadline has passed. All approved: ready. Otherwise: back to start.
create or replace function private.close_round(h uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.handovers; v_yes jsonb; v_no jsonb; v_miss jsonb; v_all int; v_said text; v_post text;
begin
  select * into r from public.handovers where id = h for update;
  if r.status <> 'awaiting_approvals' then return r.status; end if;
  select coalesce(jsonb_agg(p.full_name order by p.full_name) filter (where a.decision = 'approve'), '[]'),
         coalesce(jsonb_agg(jsonb_build_object('name', p.full_name, 'reason', a.reason) order by p.full_name) filter (where a.decision = 'object'), '[]'),
         coalesce(jsonb_agg(p.full_name order by p.full_name) filter (where a.decision is null), '[]')
    into v_yes, v_no, v_miss
    from public.handover_approvals a join public.profiles p on p.id = a.approver_id where a.handover_id = h;
  if jsonb_array_length(v_miss) > 0 and r.deadline_at >= now() then return 'awaiting_approvals'; end if;
  if jsonb_array_length(v_no) = 0 and jsonb_array_length(v_miss) = 0 then perform private.make_ready(h); return 'ready'; end if;
  v_all := jsonb_array_length(v_yes) + jsonb_array_length(v_no) + jsonb_array_length(v_miss);
  v_post := private.post_label(r.post);
  v_said := jsonb_array_length(v_yes) || ' of ' || v_all || ' approved' ||
    case when jsonb_array_length(v_no) > 0 then ', ' || jsonb_array_length(v_no) || ' rejected' else '' end ||
    case when jsonb_array_length(v_miss) > 0 then ', ' || jsonb_array_length(v_miss) || ' did not vote by the deadline' else '' end || '.' ||
    coalesce(' ' || (v_no -> 0 ->> 'name') || ': "' || (v_no -> 0 ->> 'reason') || '"', '');
  update public.handovers set status = 'rejected', ready_at = null,
         last_round = jsonb_build_object('round', r.round, 'closed_at', now(), 'approved', v_yes, 'rejected', v_no, 'missing', v_miss)
   where id = h;
  perform private.log_event(r.society_id, 'handover.round_rejected', 'handover', h::text,
    jsonb_build_object('post', r.post, 'round', r.round, 'approved', jsonb_array_length(v_yes), 'rejected', v_no, 'missing', v_miss));
  perform private.notify(r.from_profile, r.society_id, 'Your ' || v_post || ' handover was not approved',
    v_said || ' Open it to see every reason, fix what is wrong, then start a new round or change the person.', 'handover-' || h);
  if r.to_profile <> r.from_profile then
    perform private.notify(r.to_profile, r.society_id, 'The ' || v_post || ' handover was not approved',
      v_said || ' ' || private.name_of(r.from_profile) || ' fixes it and the committee votes again.', 'handover-' || h);
  end if;
  insert into public.notifications(profile_id, society_id, title, body, link)
  select a.approver_id, r.society_id, 'The ' || v_post || ' handover was not approved', v_said || ' The committee votes again once it is fixed.', 'handover-' || h
    from public.handover_approvals a where a.handover_id = h;
  perform private.notify_staff(r.society_id, 'A handover was not approved',
    v_post || ': ' || private.name_of(r.from_profile) || ' to ' || private.name_of(r.to_profile) || ', round ' || r.round || '. ' || v_said, 'handover-' || h);
  return 'rejected';
end $$;

-- The deadline closes the round (the hourly job and every read call this)
create or replace function private.refresh_handover(h uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.handovers where id = h and status = 'awaiting_approvals' and deadline_at < now()) then
    perform private.close_round(h);
  end if;
end $$;

-- Step 0: record the election. A sitting committee member does it; the result says who holds each post next.
create or replace function public.record_election(p_society text, p_held_on date, p_results jsonb, p_doc_path text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); v_id uuid; r jsonb; v_post text; v_who uuid; v_holder uuid; v_changes text[] := '{}'; v_n int := 0;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  if not private.is_committee(p_society) then raise exception 'Only a sitting committee member can record the election result.'; end if;
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) = 0 then raise exception 'Add the people who were elected.'; end if;
  if p_held_on is null then raise exception 'Add the date of the election.'; end if;
  if p_held_on > current_date then raise exception 'The election date is in the future.'; end if;
  if p_held_on < current_date - 60 then raise exception 'Record an election within 60 days of it. For an older one, ask MySociety.'; end if;
  if exists (select 1 from public.handovers where society_id = p_society and status in ('awaiting_approvals', 'ready', 'rejected', 'escalated')) then
    raise exception 'A handover is still open. Finish or cancel it before recording another election.'; end if;
  if p_doc_path is not null and position(p_society || '/elections/' in p_doc_path) <> 1 then
    raise exception 'The result document must be in the society''s election files.'; end if;
  insert into public.elections(society_id, held_on, doc_path, recorded_by) values (p_society, p_held_on, p_doc_path, v_me) returning id into v_id;
  for r in select * from jsonb_array_elements(p_results) loop
    v_post := r->>'post';
    begin v_who := (r->>'profile_id')::uuid; exception when others then raise exception 'Pick a person for every post you fill.'; end;
    if v_post is null or v_post !~ '^(president|vice_president|secretary|joint_secretary|treasurer|member(_[0-9])?)$' then raise exception 'Unknown committee post.'; end if;
    if v_who is null then raise exception 'Pick a person for the % post.', private.post_label(v_post); end if;
    if exists (select 1 from public.election_results x where x.election_id = v_id and x.post = v_post) then
      raise exception 'The % post is listed twice.', private.post_label(v_post); end if;
    if not exists (select 1 from public.memberships m where m.profile_id = v_who and m.society_id = p_society and m.kind = 'owner' and m.status = 'active') then
      raise exception 'Everyone elected must be an owner in this society (% is not).', private.name_of(v_who); end if;
    insert into public.election_results(election_id, post, profile_id) values (v_id, v_post, v_who);
    v_n := v_n + 1;
    v_holder := (select c.profile_id from public.committee_posts c where c.society_id = p_society and c.post = v_post and c.active limit 1);
    if v_holder is distinct from v_who then
      v_changes := v_changes || private.post_label(v_post);
      if v_who <> v_me then
        perform private.notify(v_who, p_society, 'You were elected ' || private.post_label(v_post),
          'The election of ' || to_char(p_held_on, 'FMDD Mon YYYY') || ' is recorded. ' ||
          coalesce(private.name_of(v_holder) || ', the outgoing ' || private.post_label(v_post) || ', starts the handover; then ', 'Next, ') ||
          'the committee votes on it.', 'handovers');
      end if;
    end if;
  end loop;
  perform private.log_event(p_society, 'election.recorded', 'election', v_id::text,
    jsonb_build_object('held_on', p_held_on, 'posts', v_n, 'changing', to_jsonb(v_changes), 'document', p_doc_path is not null));
  insert into public.notifications(profile_id, society_id, title, body, link)
  select distinct c.profile_id, p_society, 'Election result recorded',
    private.name_of(v_me) || ' recorded the election of ' || to_char(p_held_on, 'FMDD Mon YYYY') || '. ' ||
    case when cardinality(v_changes) = 0 then 'Every post stays with the same person.'
         else array_to_string(v_changes, ', ') || case when cardinality(v_changes) = 1 then ' changes' else ' change' end ||
              ' hands. Each outgoing member starts their handover; then the committee votes.' end, 'handovers'
    from public.committee_posts c where c.society_id = p_society and c.active and c.profile_id <> v_me;
  return v_id;
end $$;

-- Step 1: the outgoing holder starts the handover; every other sitting committee member is asked to vote
create or replace function public.start_handover(p_election uuid, p_post text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); e public.elections; v_from uuid; v_to uuid; v_h uuid; v_n int; v_days int; v_by date;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  select * into e from public.elections where id = p_election;
  if not found or not private.can_see(e.society_id) then raise exception 'Election not found.'; end if;
  select profile_id into v_to from public.election_results where election_id = p_election and post = p_post;
  if v_to is null then raise exception 'This post is not in the recorded result.'; end if;
  select profile_id into v_from from public.committee_posts where society_id = e.society_id and post = p_post and active limit 1;
  if v_from is null then raise exception 'Nobody holds this post now. Ask MySociety to assign it.'; end if;
  if v_from = v_to then raise exception '% keeps the post, so no handover is needed.', private.name_of(v_to); end if;
  if not private.may_start(v_from, v_to, v_me) then
    raise exception 'Only %, the outgoing %, can start this handover.', private.name_of(v_from), private.post_label(p_post); end if;
  if exists (select 1 from public.handovers where society_id = e.society_id and post = p_post and status in ('awaiting_approvals', 'ready', 'rejected', 'escalated')) then
    raise exception 'A handover for this post is already open.'; end if;
  if exists (select 1 from public.handovers where election_id = p_election and post = p_post and status = 'completed') then
    raise exception 'This post was already handed over.'; end if;
  select coalesce((select approval_days from public.society_settings where society_id = e.society_id), 7) into v_days;
  v_by := (now() + make_interval(days => v_days))::date;
  insert into public.handovers(society_id, election_id, post, from_profile, to_profile, deadline_at, round)
  values (e.society_id, p_election, p_post, v_from, v_to, now() + make_interval(days => v_days), 1) returning id into v_h;
  insert into public.handover_approvals(handover_id, approver_id)
  select distinct v_h, c.profile_id from public.committee_posts c
   where c.society_id = e.society_id and c.active and c.profile_id not in (v_from, v_to);
  get diagnostics v_n = row_count;
  insert into public.notifications(profile_id, society_id, title, body, link)
  select a.approver_id, e.society_id, 'Vote on the ' || private.post_label(p_post) || ' handover',
         private.name_of(v_from) || ' to ' || private.name_of(v_to) || '. Approve, or reject with a reason, by ' || to_char(v_by, 'FMDD Mon') || '. Every committee member votes.',
         'handover-' || v_h
    from public.handover_approvals a where a.handover_id = v_h;
  perform private.notify(case when v_me = v_to then v_from else v_to end, e.society_id, 'The ' || private.post_label(p_post) || ' handover has started',
    private.name_of(v_me) || ' started it. The committee votes by ' || to_char(v_by, 'FMDD Mon') || '.', 'handover-' || v_h);
  perform private.log_event(e.society_id, 'handover.started', 'handover', v_h::text,
    jsonb_build_object('post', p_post, 'from', private.name_of(v_from), 'to', private.name_of(v_to), 'approvers', v_n, 'round', 1));
  if v_n = 0 then perform private.make_ready(v_h); end if;
  return v_h;
end $$;

-- Step 2: each committee member votes. A rejection needs a reason. The round closes when every vote is in.
create or replace function public.decide_handover(p_handover uuid, p_approve boolean, p_reason text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_why text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  if p_approve is null then raise exception 'Approve or reject.'; end if;
  perform private.refresh_handover(p_handover);
  select * into r from public.handovers where id = p_handover for update;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  if r.status <> 'awaiting_approvals' then
    raise exception '%', case r.status when 'rejected' then 'Voting on this round has closed. You can vote again if a new round starts.'
      when 'ready' then 'Voting has closed: everyone approved.' else 'This handover is not open for votes.' end; end if;
  if not exists (select 1 from public.handover_approvals where handover_id = p_handover and approver_id = v_me) then
    raise exception 'Only the other committee members vote on this handover.'; end if;
  if exists (select 1 from public.handover_approvals where handover_id = p_handover and approver_id = v_me and decision is not null) then
    raise exception 'You have already voted in this round.'; end if;
  if not p_approve and length(coalesce(v_why, '')) < 8 then raise exception 'Say why you reject it, in a few words.'; end if;
  if length(coalesce(v_why, '')) > 400 then raise exception 'Keep the reason under 400 characters.'; end if;
  update public.handover_approvals set decision = case when p_approve then 'approve' else 'object' end,
         reason = case when p_approve then null else v_why end, decided_at = now()
   where handover_id = p_handover and approver_id = v_me;
  perform private.log_event(r.society_id, case when p_approve then 'handover.approved' else 'handover.objected' end, 'handover', p_handover::text,
    jsonb_strip_nulls(jsonb_build_object('post', r.post, 'round', r.round, 'reason', case when p_approve then null else v_why end)));
  return private.close_round(p_handover);
end $$;

-- Back to start: after a round that was not approved, the outgoing holder fixes it and starts a new round
create or replace function public.restart_handover(p_handover uuid, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_days int; v_n int; v_by date; v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  select * into r from public.handovers where id = p_handover for update;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  if not private.may_start(r.from_profile, r.to_profile, v_me) then
    raise exception 'Only %, the outgoing %, can start a new round.', private.name_of(r.from_profile), private.post_label(r.post); end if;
  if r.status <> 'rejected' then raise exception 'A new round starts only after a round that was not approved.'; end if;
  if length(coalesce(v_note, '')) > 400 then raise exception 'Keep the note under 400 characters.'; end if;
  if not exists (select 1 from public.committee_posts c where c.society_id = r.society_id and c.post = r.post and c.active and c.profile_id = r.from_profile) then
    raise exception '% no longer holds this post. Ask MySociety.', private.name_of(r.from_profile); end if;
  if not exists (select 1 from public.memberships m where m.profile_id = r.to_profile and m.society_id = r.society_id and m.kind = 'owner' and m.status = 'active') then
    raise exception '% is no longer an owner here. Change the person instead.', private.name_of(r.to_profile); end if;
  select coalesce((select approval_days from public.society_settings where society_id = r.society_id), 7) into v_days;
  v_by := (now() + make_interval(days => v_days))::date;
  delete from public.handover_approvals where handover_id = r.id;
  update public.handovers set status = 'awaiting_approvals', round = r.round + 1, round_note = v_note, ready_at = null,
         escalation_reason = null, deadline_at = now() + make_interval(days => v_days) where id = r.id;
  insert into public.handover_approvals(handover_id, approver_id)
  select distinct r.id, c.profile_id from public.committee_posts c
   where c.society_id = r.society_id and c.active and c.profile_id not in (r.from_profile, r.to_profile);
  get diagnostics v_n = row_count;
  insert into public.notifications(profile_id, society_id, title, body, link)
  select a.approver_id, r.society_id, 'Vote again on the ' || private.post_label(r.post) || ' handover',
         'Round ' || (r.round + 1) || ': ' || private.name_of(r.from_profile) || ' to ' || private.name_of(r.to_profile) || '. ' ||
         coalesce('What changed: ' || regexp_replace(v_note, '[.!?]+$', '') || '. ', '') || 'Approve, or reject with a reason, by ' || to_char(v_by, 'FMDD Mon') || '.',
         'handover-' || r.id
    from public.handover_approvals a where a.handover_id = r.id;
  perform private.notify(case when v_me = r.to_profile then r.from_profile else r.to_profile end, r.society_id,
    'The ' || private.post_label(r.post) || ' handover is back to a vote', 'Round ' || (r.round + 1) || '. The committee votes by ' || to_char(v_by, 'FMDD Mon') || '.', 'handover-' || r.id);
  perform private.log_event(r.society_id, 'handover.restarted', 'handover', r.id::text,
    jsonb_strip_nulls(jsonb_build_object('post', r.post, 'round', r.round + 1, 'note', v_note, 'approvers', v_n)));
  if v_n = 0 then perform private.make_ready(r.id); end if;
  return jsonb_build_object('ok', true, 'round', r.round + 1, 'status', case when v_n = 0 then 'ready' else 'awaiting_approvals' end,
    'message', 'Round ' || (r.round + 1) || ' started. The committee has been asked to vote again.');
end $$;

-- What the Handovers page shows: the latest election, each post in it, and who can start which handover
create or replace function public.handover_plan(p_society text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.me(); e public.elections; v_open boolean;
begin
  if v_me is null or not private.can_see(p_society) then raise exception 'Society not found.'; end if;
  v_open := exists (select 1 from public.handovers where society_id = p_society and status in ('awaiting_approvals', 'ready', 'rejected', 'escalated'));
  select * into e from public.elections where society_id = p_society order by held_on desc, recorded_at desc limit 1;
  return jsonb_build_object(
    'can_record', private.is_committee(p_society) and not v_open,
    'election', case when e.id is null then null else jsonb_build_object('id', e.id, 'held_on', e.held_on, 'recorded_by', private.name_of(e.recorded_by),
                  'recorded_at', e.recorded_at, 'doc_path', e.doc_path, 'recent', e.held_on >= current_date - 60) end,
    'posts', case when e.id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object(
        'post', x.post, 'label', private.post_label(x.post),
        'elected', jsonb_build_object('id', x.profile_id, 'name', private.name_of(x.profile_id)),
        'holder', case when c.profile_id is null then null else jsonb_build_object('id', c.profile_id, 'name', private.name_of(c.profile_id), 'on_app', hp.user_id is not null) end,
        'changes', c.profile_id is distinct from x.profile_id,
        'handover', (select jsonb_build_object('id', h.id, 'status', h.status, 'round', h.round) from public.handovers h
                      where h.election_id = e.id and h.post = x.post order by h.created_at desc limit 1),
        'can_start', c.profile_id is not null and c.profile_id <> x.profile_id and private.may_start(c.profile_id, x.profile_id, v_me)
          and not exists (select 1 from public.handovers h where h.society_id = p_society and h.post = x.post and h.status in ('awaiting_approvals', 'ready', 'rejected', 'escalated'))
          and not exists (select 1 from public.handovers h where h.election_id = e.id and h.post = x.post and h.status = 'completed'))
        order by array_position(array['president', 'vice_president', 'secretary', 'joint_secretary', 'treasurer'], x.post) nulls last, x.post)
        from public.election_results x
        left join public.committee_posts c on c.society_id = p_society and c.post = x.post and c.active
        left join public.profiles hp on hp.id = c.profile_id
       where x.election_id = e.id), '[]'::jsonb) end);
end $$;

-- One handover, for its page: adds the round, the last round's result, and who may start a new round
create or replace function public.handover_status(p_handover uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_role text; s public.society_settings;
begin
  perform private.refresh_handover(p_handover);
  select * into r from public.handovers where id = p_handover;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  select * into s from public.society_settings where society_id = r.society_id;
  v_role := case when v_me = r.from_profile then 'outgoing' when v_me = r.to_profile then 'incoming'
                 when exists (select 1 from public.handover_approvals where handover_id = r.id and approver_id = v_me) then 'approver'
                 when private.is_staff() then 'mysociety' else 'viewer' end;
  return jsonb_build_object(
    'id', r.id, 'society', r.society_id, 'post', r.post, 'post_label', private.post_label(r.post), 'status', r.status,
    'from', jsonb_build_object('id', r.from_profile, 'name', private.name_of(r.from_profile)),
    'to', jsonb_build_object('id', r.to_profile, 'name', private.name_of(r.to_profile)),
    'started_at', r.created_at, 'deadline_at', r.deadline_at, 'ready_at', r.ready_at,
    'completed_at', r.completed_at, 'completed_by', r.completed_by, 'confirmed_with', r.confirmed_with, 'escalation_reason', r.escalation_reason,
    'round', r.round, 'round_note', r.round_note, 'last_round', r.last_round,
    'demo', (select s2.demo from public.societies s2 where s2.id = r.society_id),
    'settings', jsonb_build_object('approval_days', coalesce(s.approval_days, 7), 'new_factor_wait_hours', coalesce(s.new_factor_wait_hours, 24)),
    'approvals', coalesce((select jsonb_agg(jsonb_build_object('id', a.approver_id, 'name', p.full_name, 'on_app', p.user_id is not null,
        'post', (select string_agg(private.post_label(c.post), ', ') from public.committee_posts c where c.profile_id = a.approver_id and c.society_id = r.society_id and c.active),
        'decision', a.decision, 'reason', a.reason, 'at', a.decided_at) order by p.full_name)
      from public.handover_approvals a join public.profiles p on p.id = a.approver_id where a.handover_id = r.id), '[]'),
    'me', jsonb_build_object('role', v_role,
        'decision', (select decision from public.handover_approvals where handover_id = r.id and approver_id = v_me),
        'can_hand_over', v_role = 'outgoing' and r.status = 'ready',
        'can_restart', r.status = 'rejected' and private.may_start(r.from_profile, r.to_profile, v_me),
        'can_change', v_role = 'outgoing' and r.status in ('awaiting_approvals', 'ready', 'rejected'),
        'fingerprint', case when v_role = 'outgoing' then jsonb_build_object('set_up', private.has_fingerprint(), 'usable_from', private.fingerprint_usable_from(r.society_id)) end));
end $$;

-- From migration 11, now also while a handover is back with the outgoing holder ('rejected')
create or replace function public.handover_person(p_handover uuid, p_profile uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; e public.elections; v_who uuid; v_out boolean;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  select * into r from public.handovers where id = p_handover;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  v_out := v_me = r.from_profile;
  if not (v_out or v_me = r.to_profile or private.is_staff()) then
    raise exception 'Only the outgoing member, the incoming member and MySociety can see these details.'; end if;
  v_who := coalesce(p_profile, r.to_profile);
  if v_who <> r.to_profile then
    if not v_out then raise exception 'Only the outgoing member can look up someone else for this post.'; end if;
    if r.status not in ('awaiting_approvals', 'ready', 'rejected') then raise exception 'This handover can''t be changed now.'; end if;
    if not exists (select 1 from public.memberships m where m.profile_id = v_who and m.society_id = r.society_id and m.kind = 'owner' and m.status = 'active') then
      raise exception 'Only an owner in this society can hold a committee post.'; end if;
  end if;
  select * into e from public.elections where id = r.election_id;
  return jsonb_build_object(
    'id', v_who, 'name', private.name_of(v_who), 'current', v_who = r.to_profile,
    'phone_last4', (select right(pc.phone, 4) from public.profile_contacts pc where pc.profile_id = v_who limit 1),
    'signed_up', exists (select 1 from public.profiles p where p.id = v_who and p.user_id is not null),
    'flats', coalesce((select jsonb_agg(jsonb_build_object('flat', f.flat_no, 'wing', f.wing, 'floor', f.floor, 'kind', m.kind,
                 'status', m.status, 'since', m.since, 'cert_no', m.cert_no) order by m.since, f.flat_no)
               from public.memberships m join public.flats f on f.id = m.flat_id
              where m.profile_id = v_who and m.society_id = r.society_id and m.status <> 'ended'), '[]'),
    'posts', coalesce((select jsonb_agg(jsonb_build_object('post', private.post_label(c.post), 'since', c.term_start) order by c.term_start)
               from public.committee_posts c where c.profile_id = v_who and c.society_id = r.society_id and c.active), '[]'),
    'elected', coalesce((select jsonb_agg(private.post_label(x.post) order by x.post)
               from public.election_results x where x.election_id = r.election_id and x.profile_id = v_who), '[]'),
    'election', jsonb_build_object('held_on', e.held_on, 'recorded_by', private.name_of(e.recorded_by), 'recorded_at', e.recorded_at, 'doc_path', e.doc_path),
    'candidates', case when v_out and p_profile is null and r.status in ('awaiting_approvals', 'ready', 'rejected') then coalesce((
        select jsonb_agg(jsonb_build_object('id', o.profile_id, 'name', o.full_name, 'flats', o.flats) order by o.full_name)
          from (select m.profile_id, p.full_name, string_agg(f.flat_no, ', ' order by f.flat_no) flats
                  from public.memberships m join public.profiles p on p.id = m.profile_id join public.flats f on f.id = m.flat_id
                 where m.society_id = r.society_id and m.kind = 'owner' and m.status = 'active'
                   and m.profile_id not in (r.from_profile, r.to_profile)
                 group by m.profile_id, p.full_name) o), '[]') end);
end $$;

-- From migration 11: changing the person is a new round of votes, from any state before the hand over
create or replace function public.correct_handover_recipient(p_handover uuid, p_profile uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_old uuid; v_days int; v_n int; v_from timestamptz; v_wait int; v_by date;
        v_why text := trim(coalesce(p_reason, '')); v_said text;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  perform private.refresh_handover(p_handover);
  select * into r from public.handovers where id = p_handover for update;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  if r.from_profile <> v_me then
    raise exception 'Only %, the outgoing %, can change who receives this post.', private.name_of(r.from_profile), private.post_label(r.post); end if;
  if r.status not in ('awaiting_approvals', 'ready', 'rejected') then
    raise exception '%', case r.status when 'escalated' then 'This handover is with MySociety. Ask them to correct the person.'
      when 'completed' then 'This handover is already complete.' else 'This handover was cancelled.' end; end if;
  if p_profile is null or p_profile = r.to_profile then raise exception 'Pick a different person.'; end if;
  if p_profile = r.from_profile then raise exception 'You can''t hand the post over to yourself.'; end if;
  if not exists (select 1 from public.memberships m where m.profile_id = p_profile and m.society_id = r.society_id and m.kind = 'owner' and m.status = 'active') then
    raise exception 'Only an owner in this society can hold a committee post.'; end if;
  if length(v_why) < 10 then raise exception 'Say why the person is wrong, in a few words.'; end if;
  if length(v_why) > 400 then raise exception 'Keep the reason under 400 characters.'; end if;
  if not private.fresh_fingerprint() then raise exception 'Confirm with your fingerprint, face or screen lock first.'; end if;
  v_from := private.fingerprint_usable_from(r.society_id);
  if v_from is not null then
    select coalesce((select new_factor_wait_hours from public.society_settings where society_id = r.society_id), 24) into v_wait;
    raise exception 'For safety, a fingerprint set up in the last % hours can''t change a handover. You can from %.',
      v_wait, to_char(v_from at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI am'); end if;
  v_old := r.to_profile;
  v_said := regexp_replace(v_why, '[.!?]+$', '') || '.';
  -- The recorded result named the wrong person: correct it, so the election record and the handover agree
  update public.election_results set profile_id = p_profile where election_id = r.election_id and post = r.post;
  -- Every vote was for the old person, so the committee votes again, in a new round, for the new one
  delete from public.handover_approvals where handover_id = r.id;
  select coalesce((select approval_days from public.society_settings where society_id = r.society_id), 7) into v_days;
  v_by := (now() + make_interval(days => v_days))::date;
  update public.handovers set to_profile = p_profile, status = 'awaiting_approvals', ready_at = null, round = r.round + 1,
         round_note = left('Changed the person from ' || private.name_of(v_old) || ' to ' || private.name_of(p_profile) || '. Reason: ' || v_said, 700),
         deadline_at = now() + make_interval(days => v_days) where id = r.id;
  insert into public.handover_approvals(handover_id, approver_id)
  select distinct r.id, c.profile_id from public.committee_posts c
   where c.society_id = r.society_id and c.active and c.profile_id not in (r.from_profile, p_profile);
  get diagnostics v_n = row_count;
  perform private.log_event(r.society_id, 'handover.recipient_corrected', 'handover', r.id::text,
    jsonb_build_object('post', r.post, 'from', private.name_of(v_old), 'to', private.name_of(p_profile), 'reason', v_why,
                       'method', 'fingerprint', 'approvers', v_n, 'round', r.round + 1));
  insert into public.notifications(profile_id, society_id, title, body, link)
  select a.approver_id, r.society_id, 'Vote on a corrected handover',
         private.post_label(r.post) || ': ' || private.name_of(v_me) || ' changed the incoming person from ' || private.name_of(v_old) ||
         ' to ' || private.name_of(p_profile) || '. Reason: ' || v_said || ' Approve, or reject with a reason, by ' || to_char(v_by, 'FMDD Mon') || '.',
         'handover-' || r.id
    from public.handover_approvals a where a.handover_id = r.id;
  perform private.notify(v_old, r.society_id, 'You are no longer the incoming ' || private.post_label(r.post),
    private.name_of(v_me) || ' corrected the election result to ' || private.name_of(p_profile) || '. Reason: ' || v_said ||
    ' If this is wrong, a committee member can reject it in the vote, and MySociety checks the election documents.', 'handover-' || r.id);
  perform private.notify(p_profile, r.society_id, 'You are the incoming ' || private.post_label(r.post),
    private.name_of(v_me) || ' corrected the election result to you. The committee votes by ' || to_char(v_by, 'FMDD Mon') ||
    ', then the post is handed over.', 'handover-' || r.id);
  perform private.notify_staff(r.society_id, 'A handover''s incoming person was changed',
    private.post_label(r.post) || ': ' || private.name_of(v_old) || ' to ' || private.name_of(p_profile) || ', by ' ||
    private.name_of(v_me) || '. Reason: ' || v_said, 'handover-' || r.id);
  if v_n = 0 then perform private.make_ready(r.id); end if;
  return jsonb_build_object('ok', true, 'status', case when v_n = 0 then 'ready' else 'awaiting_approvals' end,
    'message', 'Changed to ' || private.name_of(p_profile) || '. ' ||
               case when v_n = 0 then 'You can hand over now.' else 'The committee votes again, then you hand over.' end);
end $$;

-- MySociety (two people) can also resolve a handover the committee did not approve, or cancel it
create or replace function public.staff_request(p_kind text, p_reason text, p_handover uuid default null, p_society text default null, p_payload jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_soc text; v_for uuid; v_id uuid; v_days int; v_hours int; v_load jsonb;
begin
  if not private.is_staff() then raise exception 'Only the MySociety team can do this.'; end if;
  if p_kind is null or p_kind not in ('resolve_escalation', 'hand_over_for_outgoing', 'cancel_handover', 'change_settings') then raise exception 'Choose an action.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'Write the reason in a sentence.'; end if;
  if p_kind = 'change_settings' then
    if p_society is null or not exists (select 1 from public.societies where id = p_society) then raise exception 'Choose the society.'; end if;
    begin
      v_days := (p_payload ->> 'approval_days')::int; v_hours := (p_payload ->> 'new_factor_wait_hours')::int;
    exception when others then raise exception 'Settings must be whole numbers.';
    end;
    if v_days is null or v_days not between 1 and 30 then raise exception 'Approval time must be 1 to 30 days.'; end if;
    if v_hours is null or v_hours not between 0 and 168 then raise exception 'The wait after a new fingerprint must be 0 to 168 hours.'; end if;
    v_soc := p_society; v_load := jsonb_build_object('approval_days', v_days, 'new_factor_wait_hours', v_hours);
  else
    select * into r from public.handovers where id = p_handover;
    if not found then raise exception 'Handover not found.'; end if;
    v_soc := r.society_id;
    if p_kind = 'resolve_escalation' and r.status not in ('escalated', 'rejected') then raise exception 'This handover is not with MySociety or back with the outgoing member.'; end if;
    if p_kind = 'hand_over_for_outgoing' and r.status <> 'ready' then raise exception 'MySociety can hand over only once every approval is in.'; end if;
    if p_kind = 'cancel_handover' and r.status in ('completed', 'cancelled') then raise exception 'This handover is already closed.'; end if;
    if p_kind = 'hand_over_for_outgoing' then v_for := r.from_profile; end if;
  end if;
  if exists (select 1 from public.staff_requests q where q.status = 'pending' and q.kind = p_kind and q.society_id = v_soc
              and q.handover_id is not distinct from (case when p_kind = 'change_settings' then null else p_handover end)) then
    raise exception 'The same request is already waiting for a second team member.'; end if;
  insert into public.staff_requests(kind, handover_id, society_id, profile_id, reason, payload, requested_by)
  values (p_kind, case when p_kind = 'change_settings' then null else p_handover end, v_soc, v_for, trim(p_reason), v_load, v_me) returning id into v_id;
  perform private.log_event(v_soc, 'mysociety.requested', case when p_kind = 'change_settings' then 'society' else 'handover' end,
    case when p_kind = 'change_settings' then v_soc else p_handover::text end,
    jsonb_strip_nulls(jsonb_build_object('kind', p_kind, 'for', private.name_of(v_for), 'reason', trim(p_reason), 'settings', v_load)));
  insert into public.notifications(profile_id, society_id, title, body, link)
  select s.profile_id, v_soc, 'A MySociety action needs your approval',
    private.staff_kind_label(p_kind) || ': ' || trim(p_reason), 'team'
    from public.platform_staff s where s.active and s.profile_id <> v_me;
  return v_id;
end $$;

create or replace function public.staff_decide(p_request uuid, p_approve boolean, p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); q public.staff_requests; r public.handovers; s public.society_settings; v_ent text; v_ent_id text;
begin
  if not private.is_staff() then raise exception 'Only the MySociety team can do this.'; end if;
  select * into q from public.staff_requests where id = p_request for update;
  if not found or q.status <> 'pending' then raise exception 'This request is not open.'; end if;
  if q.requested_by = v_me then raise exception 'A second MySociety team member must approve this.'; end if;
  v_ent := case when q.handover_id is null then 'society' else 'handover' end;
  v_ent_id := coalesce(q.handover_id::text, q.society_id);
  if q.handover_id is not null then select * into r from public.handovers where id = q.handover_id for update; end if;
  if not p_approve then
    if length(trim(coalesce(p_note, ''))) < 8 then raise exception 'Say why, in a few words.'; end if;
    update public.staff_requests set status = 'rejected', approved_by = v_me, decided_at = now() where id = q.id;
    perform private.log_event(q.society_id, 'mysociety.rejected', v_ent, v_ent_id, jsonb_build_object('kind', q.kind, 'note', trim(p_note)));
    perform private.notify(q.requested_by, q.society_id, 'Your MySociety request was turned down', private.name_of(v_me) || ': ' || trim(p_note), 'team');
    return 'rejected';
  end if;
  if q.kind = 'resolve_escalation' then
    if r.status not in ('escalated', 'rejected') then raise exception 'This handover is not with MySociety or back with the outgoing member.'; end if;
    perform private.make_ready(r.id);
  elsif q.kind = 'hand_over_for_outgoing' then
    if r.status <> 'ready' then raise exception 'This handover is not ready to hand over.'; end if;
    perform private.complete_handover(r.id, 'mysociety', 'two MySociety team members');
  elsif q.kind = 'cancel_handover' then
    if r.status in ('completed', 'cancelled') then raise exception 'This handover is already closed.'; end if;
    update public.handovers set status = 'cancelled' where id = r.id;
  elsif q.kind = 'change_settings' then
    select * into s from public.society_settings where society_id = q.society_id;
    insert into public.society_settings(society_id, approval_days, new_factor_wait_hours, updated_at, updated_by)
    values (q.society_id, (q.payload ->> 'approval_days')::int, (q.payload ->> 'new_factor_wait_hours')::int, now(), v_me)
    on conflict (society_id) do update set approval_days = excluded.approval_days, new_factor_wait_hours = excluded.new_factor_wait_hours,
      updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  else
    raise exception 'This kind of request is no longer used.';
  end if;
  update public.staff_requests set status = 'done', approved_by = v_me, decided_at = now() where id = q.id;
  perform private.log_event(q.society_id, 'mysociety.' || q.kind, v_ent, v_ent_id,
    jsonb_strip_nulls(jsonb_build_object('for', private.name_of(q.profile_id), 'reason', q.reason,
      'asked_by', private.name_of(q.requested_by), 'approved_by', private.name_of(v_me),
      'before', case when q.kind = 'change_settings' then jsonb_build_object('approval_days', coalesce(s.approval_days, 7), 'new_factor_wait_hours', coalesce(s.new_factor_wait_hours, 24)) end,
      'after', case when q.kind = 'change_settings' then q.payload end)));
  if q.handover_id is not null then
    perform private.notify_committee(q.society_id, 'MySociety acted on the ' || private.post_label(r.post) || ' handover',
      case q.kind when 'resolve_escalation' then 'Resolved: the election is valid, so ' || private.name_of(r.from_profile) || ' can hand over now.'
                  when 'hand_over_for_outgoing' then 'Handed over for ' || private.name_of(r.from_profile) || '.'
                  else 'Cancelled. Nobody''s post changed.' end || ' Reason: ' || q.reason, 'handover-' || r.id);
    -- The incoming person is often not on the committee yet, so tell them too (once)
    if not exists (select 1 from public.committee_posts c where c.society_id = q.society_id and c.profile_id = r.to_profile and c.active) then
      perform private.notify(r.to_profile, q.society_id,
        case q.kind when 'cancel_handover' then 'Your ' || private.post_label(r.post) || ' handover was cancelled'
                    else 'MySociety acted on your ' || private.post_label(r.post) || ' handover' end,
        case q.kind when 'resolve_escalation' then 'Resolved: the election is valid, so ' || private.name_of(r.from_profile) || ' can hand over now.'
                    when 'cancel_handover' then 'Nobody''s post changed. Reason: ' || q.reason
                    else 'Reason: ' || q.reason end, 'handover-' || r.id);
    end if;
  else
    perform private.notify_committee(q.society_id, 'MySociety changed the handover settings',
      'Approvals within ' || (q.payload ->> 'approval_days') || ' days. A new fingerprint waits ' || (q.payload ->> 'new_factor_wait_hours') || ' hours before it can hand over a post. Reason: ' || q.reason, 'log');
  end if;
  return 'done';
end $$;

-- Demo only: committee members without the app (Anita, Hegde, Vivek in the demo) can't vote themselves.
-- A MySociety team member enters their votes so the demo can run end to end. Each vote is logged as theirs,
-- marked as a demo vote entered by the team member. Refused outside the demo society.
create or replace function public.demo_fill_votes(p_handover uuid, p_reject boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; a record; v_n int := 0; v_rej boolean; v_why text;
begin
  if not private.is_staff() then raise exception 'Only the MySociety team can do this.'; end if;
  select * into r from public.handovers where id = p_handover for update;
  if not found then raise exception 'Handover not found.'; end if;
  if not exists (select 1 from public.societies s where s.id = r.society_id and s.demo) then raise exception 'This works only in the demo society.'; end if;
  if r.status <> 'awaiting_approvals' then raise exception 'This handover is not waiting for votes.'; end if;
  for a in select ha.approver_id from public.handover_approvals ha join public.profiles p on p.id = ha.approver_id
            where ha.handover_id = r.id and ha.decision is null and p.user_id is null order by p.full_name loop
    v_rej := coalesce(p_reject, false) and v_n = 0;
    v_why := case when v_rej then 'I was not at the AGM. Please share the signed result sheet with the committee first.' end;
    update public.handover_approvals set decision = case when v_rej then 'object' else 'approve' end, reason = v_why, decided_at = now()
     where handover_id = r.id and approver_id = a.approver_id;
    perform private.log_event(r.society_id, case when v_rej then 'handover.objected' else 'handover.approved' end, 'handover', r.id::text,
      jsonb_strip_nulls(jsonb_build_object('post', r.post, 'round', r.round, 'reason', v_why, 'demo', true, 'entered_by', private.name_of(v_me))), a.approver_id);
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'Everyone without the app has already voted.'; end if;
  return jsonb_build_object('filled', v_n, 'status', private.close_round(r.id));
end $$;

-- The demo now starts at step zero: the committee as it stands, no election recorded yet
create or replace function private.seed_scenario() returns void
language plpgsql security definer set search_path = '' as $$
declare v_p uuid; v_l uuid; r record;
begin
  -- UPI: two matched, one waiting for the bank statement, one where the bank amount differs
  for r in select * from (values ('03','A-605','602208114503', true), ('05','D-903','602208771269', true),
                                 ('06','E-108','602211384410', false), ('07','D-101','602211990057', false)) x(n, flat, utr, matched) loop
    insert into public.payments(society_id, flat_id, due_id, payer_profile, amount, ref, status, utr, utr_at)
    select 'vv', d.flat_id, d.id, ('00000000-0000-4000-8000-0000000000' || r.n)::uuid, d.amount,
           'MS' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)), 'awaiting_match', r.utr, now() - interval '5 hours'
      from public.dues d join public.flats f on f.id = d.flat_id where f.society_id = 'vv' and f.flat_no = r.flat
    returning id into v_p;
    perform private.log_event('vv', 'payment.utr_submitted', 'payment', v_p::text, jsonb_build_object('utr', r.utr), ('00000000-0000-4000-8000-0000000000' || r.n)::uuid);
    if r.matched then
      insert into public.bank_lines(society_id, value_date, amount, utr, narration)
      select 'vv', current_date, p.amount, r.utr, 'UPI/CR/' || r.utr || '/' || upper(split_part(private.name_of(p.payer_profile), ' ', 1))
        from public.payments p where p.id = v_p returning id into v_l;
      perform private.match(v_p, v_l);
    end if;
  end loop;
end $$;

revoke all on function private.may_start(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function private.close_round(uuid) from public, anon, authenticated;
revoke all on function public.restart_handover(uuid, text) from public, anon;
grant execute on function public.restart_handover(uuid, text) to authenticated;
revoke all on function public.handover_plan(text) from public, anon;
grant execute on function public.handover_plan(text) to authenticated;
revoke all on function public.demo_fill_votes(uuid, boolean) from public, anon;
grant execute on function public.demo_fill_votes(uuid, boolean) to authenticated;
