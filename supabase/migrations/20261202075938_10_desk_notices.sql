-- 10_desk_notices
-- Found while testing the MySociety desk through the app (2 Dec 2026):
--  * When MySociety cancelled Kavya's Secretary handover, only the committee was told. Kavya, the incoming person,
--    isn't on the committee yet, so she never heard. staff_decide() now tells the incoming person too, unless they
--    already hold a post (then the committee notice reaches them).
--  * The team's "needs your approval" notice read "cancel handover: ...". It now uses a plain label.
-- Nothing else in staff_request() or staff_decide() changed.

create or replace function private.staff_kind_label(p_kind text) returns text
language sql immutable set search_path = '' as $$
  select case p_kind when 'resolve_escalation' then 'Resolve an escalated handover'
                     when 'hand_over_for_outgoing' then 'Hand over for the outgoing member'
                     when 'cancel_handover' then 'Cancel a handover'
                     when 'change_settings' then 'Change handover settings'
                     else replace(p_kind, '_', ' ') end
$$;
revoke all on function private.staff_kind_label(text) from public, anon, authenticated, service_role;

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

revoke all on function public.staff_request(text, text, uuid, text, jsonb) from public, anon;
grant execute on function public.staff_request(text, text, uuid, text, jsonb) to authenticated;
revoke all on function public.staff_decide(uuid, boolean, text) from public, anon;
grant execute on function public.staff_decide(uuid, boolean, text) to authenticated;
