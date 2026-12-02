-- 08_one_step_handover
-- Plan change from Aditya, 2 Dec 2026, built by Claude Code with his OK:
--  * No handover codes. Once every approval is in, the handover is 'ready' and the outgoing holder presses
--    Hand over. That one step moves the post: the outgoing holder's access for it ends, the incoming person's starts.
--  * The step needs a fresh fingerprint, face or screen-lock check (Supabase MFA WebAuthn): the caller's JWT must be
--    aal2 with a WebAuthn entry in amr from the last 5 minutes. A fingerprint set up recently can't be used until the
--    society's wait has passed (MySociety sets it; 0 hours for the demo society so the pitch runs in one sitting).
--  * MySociety (one team member asks, a different one approves) can resolve an escalation, hand over for an outgoing
--    holder who can't, cancel a handover, and change a society's handover settings. Every step is logged.
--  * Setting up or removing a fingerprint is logged in the person's societies and the person is told.

-- 1. Settings MySociety controls, per society
create table public.society_settings (
  society_id text primary key references public.societies(id) on delete cascade,
  approval_days integer not null default 7 check (approval_days between 1 and 30),
  new_factor_wait_hours integer not null default 24 check (new_factor_wait_hours between 0 and 168),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);
alter table public.society_settings enable row level security;
revoke all on public.society_settings from anon, authenticated;
grant select on public.society_settings to authenticated;
create policy "read society settings" on public.society_settings for select to authenticated using (private.can_see(society_id));
insert into public.society_settings(society_id) select id from public.societies on conflict do nothing;
update public.society_settings set new_factor_wait_hours = 0 where society_id = 'vv';

create or replace function private.on_society() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.society_settings(society_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_society_created after insert on public.societies for each row execute function private.on_society();

-- 2. Handovers: 'ready' replaces 'awaiting_codes'
alter table public.handovers drop constraint handovers_status_check;
alter table public.handovers
  add column ready_at timestamptz,
  add column completed_by text check (completed_by in ('outgoing', 'mysociety')),
  add column confirmed_with text;
update public.handovers set ready_at = codes_issued_at where codes_issued_at is not null;
update public.handovers set status = 'ready' where status = 'awaiting_codes';
update public.handovers set completed_by = 'outgoing', confirmed_with = 'code' where status = 'completed';
alter table public.handovers add constraint handovers_status_check
  check (status in ('awaiting_approvals', 'ready', 'escalated', 'completed', 'cancelled'));

-- The code machinery goes: fewer tables and actions, less to attack
drop function public.confirm_handover(uuid, text);
drop function public.reveal_my_code(uuid);
drop function private.try_complete(uuid);
drop function private.issue_codes(uuid);
drop function private.issue_code(uuid, uuid, text, text);
drop function private.code_hash(text, uuid, uuid);
drop function private.new_code();
drop table public.code_inbox;
drop table public.handover_codes;
alter table public.handovers drop column codes_issued_at;

-- 3. MySociety requests: handover actions and society settings
alter table public.staff_requests drop constraint staff_requests_kind_check;
alter table public.staff_requests alter column handover_id drop not null;
alter table public.staff_requests add column society_id text references public.societies(id), add column payload jsonb;
update public.staff_requests q set society_id = h.society_id from public.handovers h where h.id = q.handover_id;
alter table public.staff_requests alter column society_id set not null;
-- new_code and confirm_for_party stay valid for past rows only; staff_request() no longer accepts them
alter table public.staff_requests add constraint staff_requests_kind_check
  check (kind in ('resolve_escalation', 'hand_over_for_outgoing', 'cancel_handover', 'change_settings', 'new_code', 'confirm_for_party'));
alter table public.staff_requests add constraint staff_requests_target_check check (kind = 'change_settings' or handover_id is not null);
drop policy "read staff requests" on public.staff_requests;
create policy "read staff requests" on public.staff_requests for select to authenticated
  using ((select private.is_staff()) or private.is_committee(society_id));

-- 4. Fingerprint checks
-- True when this request's session passed a WebAuthn check (fingerprint, face or screen lock) in the last 5 minutes
create or replace function private.fresh_fingerprint() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end) a
                  where a ->> 'method' like '%webauthn%'
                    and to_timestamp((a ->> 'timestamp')::double precision) > now() - interval '5 minutes')
$$;
create or replace function private.has_fingerprint() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.factor_type::text = 'webauthn' and f.status::text = 'verified')
$$;
-- When the newest fingerprint becomes usable for a handover in this society (null if none, or already usable)
create or replace function private.fingerprint_usable_from(soc text) returns timestamptz language sql stable security definer set search_path = '' as $$
  select nullif(greatest(max(f.created_at) + make_interval(hours => coalesce((select s.new_factor_wait_hours from public.society_settings s where s.society_id = soc), 24)), now()), now())
    from auth.mfa_factors f where f.user_id = auth.uid() and f.factor_type::text = 'webauthn' and f.status::text = 'verified'
$$;

-- 5. The transfer, and the 'ready' step
create or replace function private.complete_handover(h uuid, by text, method text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.handovers;
begin
  select * into r from public.handovers where id = h for update;
  update public.committee_posts set active = false, term_end = current_date where society_id = r.society_id and post = r.post and active;
  insert into public.committee_posts(society_id, post, profile_id, term_start, source) values (r.society_id, r.post, r.to_profile, current_date, 'handover');
  update public.handovers set status = 'completed', completed_at = now(), completed_by = by, confirmed_with = method where id = h;
  perform private.log_event(r.society_id, 'handover.completed', 'handover', h::text,
    jsonb_build_object('post', r.post, 'from', private.name_of(r.from_profile), 'to', private.name_of(r.to_profile), 'by', by, 'method', method));
  perform private.notify_committee(r.society_id, private.post_label(r.post) || ' handover is complete',
    private.name_of(r.to_profile) || ' now holds the post. ' || private.name_of(r.from_profile) || '''s access as ' || private.post_label(r.post) || ' has ended.', 'handover-' || h);
  perform private.notify(r.from_profile, r.society_id, 'Your handover is complete',
    case when by = 'mysociety' then 'MySociety handed the post over for you, with two team members agreeing. ' else '' end ||
    'Thank you for your term. Your access as ' || private.post_label(r.post) || ' has ended; your flat access is unchanged.', 'handover-' || h);
end $$;

create or replace function private.make_ready(h uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.handovers;
begin
  update public.handovers set status = 'ready', ready_at = now() where id = h returning * into r;
  perform private.log_event(r.society_id, 'handover.ready', 'handover', h::text, jsonb_build_object('post', r.post, 'from', private.name_of(r.from_profile)));
  perform private.notify(r.from_profile, r.society_id, 'Hand over the ' || private.post_label(r.post) || ' post',
    'Everyone approved. Open the handover, press Hand over and confirm with your fingerprint.', 'handover-' || h);
  perform private.notify(r.to_profile, r.society_id, 'Everyone approved your handover',
    private.name_of(r.from_profile) || ' hands the post over next. You''ll be told the moment it''s done.', 'handover-' || h);
end $$;

-- 6. Hand over: the outgoing holder, after every approval, with a fresh fingerprint
create or replace function public.hand_over(p_handover uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_from timestamptz; v_wait integer;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  select * into r from public.handovers where id = p_handover for update;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  if r.from_profile <> v_me then
    raise exception 'Only %, the outgoing %, can hand over this post.', private.name_of(r.from_profile), private.post_label(r.post); end if;
  if r.status <> 'ready' then
    raise exception '%', case r.status when 'awaiting_approvals' then 'Not every committee member has approved yet.'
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

-- 7. Approvals, start and expiry now lead to 'ready'
create or replace function public.decide_handover(p_handover uuid, p_approve boolean, p_reason text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_left int;
begin
  perform private.refresh_handover(p_handover);
  select * into r from public.handovers where id = p_handover for update;
  if not found then raise exception 'Handover not found.'; end if;
  if r.status <> 'awaiting_approvals' then raise exception 'This handover is no longer waiting for approvals.'; end if;
  if not exists (select 1 from public.handover_approvals where handover_id = p_handover and approver_id = v_me) then
    raise exception 'You are not one of the approvers for this handover.'; end if;
  if exists (select 1 from public.handover_approvals where handover_id = p_handover and approver_id = v_me and decision is not null) then
    raise exception 'You have already given your decision.'; end if;
  if not p_approve and length(trim(coalesce(p_reason, ''))) < 8 then raise exception 'Say why you object, in a few words.'; end if;
  update public.handover_approvals set decision = case when p_approve then 'approve' else 'object' end,
         reason = nullif(trim(coalesce(p_reason, '')), ''), decided_at = now()
   where handover_id = p_handover and approver_id = v_me;
  perform private.log_event(r.society_id, case when p_approve then 'handover.approved' else 'handover.objected' end, 'handover', p_handover::text,
    jsonb_build_object('post', r.post, 'reason', nullif(trim(coalesce(p_reason, '')), '')));
  if not p_approve then
    update public.handovers set status = 'escalated', escalation_reason = 'A committee member objected: ' || trim(p_reason) where id = p_handover;
    perform private.log_event(r.society_id, 'handover.escalated', 'handover', p_handover::text, jsonb_build_object('reason', 'objection'));
    perform private.notify_staff(r.society_id, 'Handover needs MySociety review', private.post_label(r.post) || ': a committee member objected.', 'handover-' || p_handover);
    perform private.notify(r.to_profile, r.society_id, 'Your handover is with MySociety', 'A committee member objected. MySociety will check the election documents.', 'handover-' || p_handover);
    return 'escalated';
  end if;
  select count(*) into v_left from public.handover_approvals where handover_id = p_handover and decision is distinct from 'approve';
  if v_left = 0 then perform private.make_ready(p_handover); return 'ready'; end if;
  return 'awaiting_approvals';
end $$;

create or replace function public.start_handover(p_election uuid, p_post text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); e public.elections; v_from uuid; v_h uuid; v_n int; v_days int;
begin
  select * into e from public.elections where id = p_election;
  if not found or not private.can_see(e.society_id) then raise exception 'Election not found.'; end if;
  if not exists (select 1 from public.election_results where election_id = p_election and post = p_post and profile_id = v_me) then
    raise exception 'Only the person elected to this post can start its handover.'; end if;
  select profile_id into v_from from public.committee_posts where society_id = e.society_id and post = p_post and active;
  if v_from is null then raise exception 'Nobody holds this post now. Ask MySociety to assign it.'; end if;
  if v_from = v_me then raise exception 'You already hold this post, so no handover is needed.'; end if;
  if exists (select 1 from public.handovers where society_id = e.society_id and post = p_post and status in ('awaiting_approvals', 'ready', 'escalated')) then
    raise exception 'A handover for this post is already open.'; end if;
  select coalesce((select approval_days from public.society_settings where society_id = e.society_id), 7) into v_days;
  insert into public.handovers(society_id, election_id, post, from_profile, to_profile, deadline_at)
  values (e.society_id, p_election, p_post, v_from, v_me, now() + make_interval(days => v_days)) returning id into v_h;
  insert into public.handover_approvals(handover_id, approver_id)
  select distinct v_h, c.profile_id from public.committee_posts c
   where c.society_id = e.society_id and c.active and c.profile_id not in (v_from, v_me);
  get diagnostics v_n = row_count;
  insert into public.notifications(profile_id, society_id, title, body, link)
  select a.approver_id, e.society_id, 'Approve a committee handover',
         private.post_label(p_post) || ': ' || private.name_of(v_from) || ' to ' || private.name_of(v_me) || '. Every committee member must approve within ' || v_days || ' days.',
         'handover-' || v_h
    from public.handover_approvals a where a.handover_id = v_h;
  perform private.log_event(e.society_id, 'handover.started', 'handover', v_h::text,
    jsonb_build_object('post', p_post, 'from', private.name_of(v_from), 'to', private.name_of(v_me), 'approvers', v_n));
  if v_n = 0 then perform private.make_ready(v_h); end if;
  return v_h;
end $$;

create or replace function private.refresh_handover(h uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_soc text; v_post text;
begin
  update public.handovers set status = 'escalated', escalation_reason = 'Not every committee member answered by the deadline.'
   where id = h and status = 'awaiting_approvals' and deadline_at < now() returning society_id, post into v_soc, v_post;
  if found then
    perform private.log_event(v_soc, 'handover.escalated', 'handover', h::text, jsonb_build_object('reason', 'deadline passed'), null);
    perform private.notify_staff(v_soc, 'Handover needs MySociety review', private.post_label(v_post) || ': approvals did not arrive by the deadline.', 'handover-' || h);
  end if;
end $$;

-- 8. What the handover screen needs, in one call
create or replace function public.handover_status(p_handover uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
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
    'settings', jsonb_build_object('approval_days', coalesce(s.approval_days, 7), 'new_factor_wait_hours', coalesce(s.new_factor_wait_hours, 24)),
    'approvals', coalesce((select jsonb_agg(jsonb_build_object('id', a.approver_id, 'name', p.full_name,
        'post', (select string_agg(private.post_label(c.post), ', ') from public.committee_posts c where c.profile_id = a.approver_id and c.society_id = r.society_id and c.active),
        'decision', a.decision, 'reason', a.reason, 'at', a.decided_at) order by p.full_name)
      from public.handover_approvals a join public.profiles p on p.id = a.approver_id where a.handover_id = r.id), '[]'),
    'me', jsonb_build_object('role', v_role,
        'decision', (select decision from public.handover_approvals where handover_id = r.id and approver_id = v_me),
        'can_hand_over', v_role = 'outgoing' and r.status = 'ready',
        'fingerprint', case when v_role = 'outgoing' then jsonb_build_object('set_up', private.has_fingerprint(), 'usable_from', private.fingerprint_usable_from(r.society_id)) end));
end $$;

-- 9. MySociety: one asks, a different one approves
drop function public.staff_request(text, uuid, uuid, text);
create or replace function public.staff_request(p_kind text, p_reason text, p_handover uuid default null, p_society text default null, p_payload jsonb default null)
returns uuid language plpgsql security definer set search_path = '' as $$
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
    if p_kind = 'resolve_escalation' and r.status <> 'escalated' then raise exception 'This handover is not with MySociety.'; end if;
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
  select s.profile_id, v_soc, 'A MySociety action needs your approval', replace(p_kind, '_', ' ') || ': ' || trim(p_reason), 'team'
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
    if r.status <> 'escalated' then raise exception 'This handover is not with MySociety.'; end if;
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
  else
    perform private.notify_committee(q.society_id, 'MySociety changed the handover settings',
      'Approvals within ' || (q.payload ->> 'approval_days') || ' days. A new fingerprint waits ' || (q.payload ->> 'new_factor_wait_hours') || ' hours before it can hand over a post. Reason: ' || q.reason, 'log');
  end if;
  return 'done';
end $$;

-- 10. Fingerprint set up or removed: logged in the person's societies, and the person is told
create or replace function private.on_fingerprint_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_added boolean; v_user uuid; v_device text; v_p uuid; v_soc text;
begin
  begin
    if tg_op = 'DELETE' then
      if old.factor_type::text <> 'webauthn' or old.status::text <> 'verified' then return old; end if;
      v_added := false; v_user := old.user_id; v_device := old.friendly_name;
    else
      if new.factor_type::text <> 'webauthn' or new.status::text <> 'verified' or (tg_op = 'UPDATE' and old.status::text = 'verified') then return new; end if;
      v_added := true; v_user := new.user_id; v_device := new.friendly_name;
    end if;
    select id into v_p from public.profiles where user_id = v_user;
    if v_p is not null then
      for v_soc in select m.society_id from public.memberships m where m.profile_id = v_p and m.status = 'active'
                   union select c.society_id from public.committee_posts c where c.profile_id = v_p and c.active loop
        perform private.log_event(v_soc, case when v_added then 'security.fingerprint_added' else 'security.fingerprint_removed' end,
          'profile', v_p::text, jsonb_build_object('device', v_device), v_p);
      end loop;
      perform private.notify(v_p, null, case when v_added then 'Fingerprint confirmation set up' else 'Fingerprint confirmation removed' end,
        coalesce(v_device, 'A device') || '. If this wasn''t you, tell MySociety at once.', 'more');
    end if;
  exception when others then
    raise warning 'on_fingerprint_change: %', sqlerrm;   -- never block Supabase Auth itself
  end;
  return coalesce(new, old);
end $$;
create trigger on_fingerprint_change after insert or update of status or delete on auth.mfa_factors
  for each row execute function private.on_fingerprint_change();

-- 11. Demo reset without the code tables; the demo society's settings go back to the pitch values
create or replace function public.demo_reset() returns jsonb language plpgsql security definer set search_path = '' as $$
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
  update public.bills set status = seed_status where status <> seed_status;
  delete from public.committee_posts where source = 'handover';
  update public.committee_posts set active = true, term_end = null where source = 'seed' and not active;
  update public.society_settings set approval_days = 7, new_factor_wait_hours = 0, updated_at = now(), updated_by = null where society_id = 'vv';
  perform private.link_auth_users();
  perform private.log_event('vv', 'demo.reset', 'demo', null, '{}');
  perform private.seed_scenario();
  return jsonb_build_object('ok', true, 'at', now());
end $$;

-- 12. Who may call what
revoke all on function public.hand_over(uuid) from public, anon;
grant execute on function public.hand_over(uuid) to authenticated;
revoke all on function public.staff_request(text, text, uuid, text, jsonb) from public, anon;
grant execute on function public.staff_request(text, text, uuid, text, jsonb) to authenticated;
revoke all on function private.fresh_fingerprint() from public, anon, authenticated, service_role;
revoke all on function private.has_fingerprint() from public, anon, authenticated, service_role;
revoke all on function private.fingerprint_usable_from(text) from public, anon, authenticated, service_role;
revoke all on function private.complete_handover(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function private.make_ready(uuid) from public, anon, authenticated, service_role;
revoke all on function private.on_fingerprint_change() from public, anon, authenticated, service_role;
revoke all on function private.on_society() from public, anon, authenticated, service_role;
