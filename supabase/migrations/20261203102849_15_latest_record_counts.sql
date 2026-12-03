-- 15_latest_record_counts (Claude Code, 3 Dec 2026)
-- The election result recorded last is the one in force, whatever date it carries. Before, the Handovers page
-- followed the latest election date, so a corrected result with an earlier date was ignored and no Start handover
-- button appeared. A handover can now start only from that current result (before, any recorded election of the
-- society was accepted). The log notes which earlier record a new one replaces.

create or replace function private.current_election(p_society text)
 returns uuid
 language sql
 stable security definer
 set search_path to ''
as $function$
  select id from public.elections where society_id = p_society order by recorded_at desc, id desc limit 1 $function$;
revoke all on function private.current_election(text) from public, anon, authenticated;

create or replace function public.handover_plan(p_society text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
declare v_me uuid := private.me(); e public.elections; v_open boolean;
begin
  if v_me is null or not private.can_see(p_society) then raise exception 'Society not found.'; end if;
  v_open := exists (select 1 from public.handovers where society_id = p_society and status in ('awaiting_approvals', 'ready', 'rejected', 'escalated'));
  -- The result recorded last is in force, even when it carries an earlier date (a correction)
  select * into e from public.elections where id = private.current_election(p_society);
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
end $function$;

create or replace function public.start_handover(p_election uuid, p_post text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_me uuid := private.me(); e public.elections; v_from uuid; v_to uuid; v_h uuid; v_n int; v_days int; v_by date;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  select * into e from public.elections where id = p_election;
  if not found or not private.can_see(e.society_id) then raise exception 'Election not found.'; end if;
  if e.id is distinct from private.current_election(e.society_id) then
    raise exception 'A newer election result has been recorded. Start the handover from it on the Handovers page.'; end if;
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
end $function$;

create or replace function public.record_election(p_society text, p_held_on date, p_results jsonb, p_doc_path text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_me uuid := private.me(); v_id uuid; r jsonb; v_post text; v_who uuid; v_holder uuid; v_changes text[] := '{}'; v_n int := 0; v_prev uuid;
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
  v_prev := private.current_election(p_society);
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
    jsonb_build_object('held_on', p_held_on, 'posts', v_n, 'changing', to_jsonb(v_changes), 'document', p_doc_path is not null, 'replaces', v_prev));
  insert into public.notifications(profile_id, society_id, title, body, link)
  select distinct c.profile_id, p_society, 'Election result recorded',
    private.name_of(v_me) || ' recorded the election of ' || to_char(p_held_on, 'FMDD Mon YYYY') || '. ' ||
    case when cardinality(v_changes) = 0 then 'Every post stays with the same person.'
         else array_to_string(v_changes, ', ') || case when cardinality(v_changes) = 1 then ' changes' else ' change' end ||
              ' hands. Each outgoing member starts their handover; then the committee votes.' end, 'handovers'
    from public.committee_posts c where c.society_id = p_society and c.active and c.profile_id <> v_me;
  return v_id;
end $function$;
