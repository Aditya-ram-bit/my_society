-- 11_confirm_recipient
-- Asked by Aditya (2 Dec 2026): pressing Hand over first shows who gets the post, with every detail on record, so the
-- outgoing member can check it is the person the society elected. If it isn't, they change the person right there.
--  * handover_person(): the incoming person's details, or (outgoing member only) the details of an owner they might pick
--    instead, plus the owners they can pick from. Mobile numbers show only the last 4 digits.
--  * correct_handover_recipient(): the outgoing member changes who receives the post, confirmed by fingerprint. The
--    recorded election result for that post is corrected to match, every committee approval starts again for the new
--    person, and the committee, both people and MySociety are told. Nothing moves until the committee approves again.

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
    if r.status not in ('awaiting_approvals', 'ready') then raise exception 'This handover can''t be changed now.'; end if;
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
    'candidates', case when v_out and p_profile is null and r.status in ('awaiting_approvals', 'ready') then coalesce((
        select jsonb_agg(jsonb_build_object('id', o.profile_id, 'name', o.full_name, 'flats', o.flats) order by o.full_name)
          from (select m.profile_id, p.full_name, string_agg(f.flat_no, ', ' order by f.flat_no) flats
                  from public.memberships m join public.profiles p on p.id = m.profile_id join public.flats f on f.id = m.flat_id
                 where m.society_id = r.society_id and m.kind = 'owner' and m.status = 'active'
                   and m.profile_id not in (r.from_profile, r.to_profile)
                 group by m.profile_id, p.full_name) o), '[]') end);
end $$;

create or replace function public.correct_handover_recipient(p_handover uuid, p_profile uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.handovers; v_old uuid; v_days int; v_n int; v_from timestamptz; v_wait int;
        v_why text := trim(coalesce(p_reason, '')); v_said text;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;
  perform private.refresh_handover(p_handover);
  select * into r from public.handovers where id = p_handover for update;
  if not found or not private.can_see(r.society_id) then raise exception 'Handover not found.'; end if;
  if r.from_profile <> v_me then
    raise exception 'Only %, the outgoing %, can change who receives this post.', private.name_of(r.from_profile), private.post_label(r.post); end if;
  if r.status not in ('awaiting_approvals', 'ready') then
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
  -- Every approval was for the old person, so the committee approves again for the new one
  delete from public.handover_approvals where handover_id = r.id;
  select coalesce((select approval_days from public.society_settings where society_id = r.society_id), 7) into v_days;
  update public.handovers set to_profile = p_profile, status = 'awaiting_approvals', ready_at = null,
         deadline_at = now() + make_interval(days => v_days) where id = r.id;
  insert into public.handover_approvals(handover_id, approver_id)
  select distinct r.id, c.profile_id from public.committee_posts c
   where c.society_id = r.society_id and c.active and c.profile_id not in (r.from_profile, p_profile);
  get diagnostics v_n = row_count;
  perform private.log_event(r.society_id, 'handover.recipient_corrected', 'handover', r.id::text,
    jsonb_build_object('post', r.post, 'from', private.name_of(v_old), 'to', private.name_of(p_profile), 'reason', v_why,
                       'method', 'fingerprint', 'approvers', v_n));
  insert into public.notifications(profile_id, society_id, title, body, link)
  select a.approver_id, r.society_id, 'Approve a corrected handover',
         private.post_label(r.post) || ': ' || private.name_of(v_me) || ' changed the incoming person from ' || private.name_of(v_old) ||
         ' to ' || private.name_of(p_profile) || '. Reason: ' || v_said || ' Every committee member must approve again within ' || v_days || ' days.',
         'handover-' || r.id
    from public.handover_approvals a where a.handover_id = r.id;
  perform private.notify(v_old, r.society_id, 'You are no longer the incoming ' || private.post_label(r.post),
    private.name_of(v_me) || ' corrected the election result to ' || private.name_of(p_profile) || '. Reason: ' || v_said ||
    ' If this is wrong, ask a committee member to object; MySociety then checks the election documents.', 'handover-' || r.id);
  perform private.notify(p_profile, r.society_id, 'You are the incoming ' || private.post_label(r.post),
    private.name_of(v_me) || ' corrected the election result to you. The committee approves within ' || v_days ||
    ' days, then the post is handed over.', 'handover-' || r.id);
  perform private.notify_staff(r.society_id, 'A handover''s incoming person was changed',
    private.post_label(r.post) || ': ' || private.name_of(v_old) || ' to ' || private.name_of(p_profile) || ', by ' ||
    private.name_of(v_me) || '. Reason: ' || v_said, 'handover-' || r.id);
  if v_n = 0 then perform private.make_ready(r.id); end if;
  return jsonb_build_object('ok', true, 'status', case when v_n = 0 then 'ready' else 'awaiting_approvals' end,
    'message', 'Changed to ' || private.name_of(p_profile) || '. ' ||
               case when v_n = 0 then 'You can hand over now.' else 'The committee approves again, then you hand over.' end);
end $$;

revoke all on function public.handover_person(uuid, uuid) from public, anon;
grant execute on function public.handover_person(uuid, uuid) to authenticated;
revoke all on function public.correct_handover_recipient(uuid, uuid, text) from public, anon;
grant execute on function public.correct_handover_recipient(uuid, uuid, text) to authenticated;
