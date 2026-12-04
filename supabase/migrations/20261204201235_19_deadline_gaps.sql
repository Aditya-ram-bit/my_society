-- 19: two gaps found reviewing the deadline paths (Claude Code, 5 Dec 2026).
-- 1. A ratify vote with no quorum or a tie told owners "the committee can hold the vote again", but a ratify vote
--    can't be held again (a work has one emergency fix). It now says the fix goes to the general body, as a rejection does.
-- 2. A vendor link reissued after the deadline was expired at once. Reissuing now gives at least 2 more days,
--    moving the deadline for every vendor who hasn't answered, as inviting does.

create or replace function private.finish_poll(p_poll uuid) returns text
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
    v_msg := case v_res when 'ratify' then 'Owners approved the emergency fix.' when 'reject' then 'Owners did not approve the emergency fix. It goes to the general body.'
             when 'no_quorum' then 'No decision on the emergency fix: fewer than half the flats voted. It goes to the general body.'
             else 'No decision on the emergency fix: the vote was tied. It goes to the general body.' end;
  end if;
  v_msg := coalesce(v_msg, case v_res when 'no_quorum' then 'No decision: fewer than half the flats voted. The committee can hold the vote again.'
                                      else 'No decision: the vote was tied. The committee can hold the vote again.' end);
  perform private.log_event(w.society_id, 'work.vote_closed', 'work', w.id::text,
    jsonb_strip_nulls(jsonb_build_object('vote', p.kind, 'result', case when p.kind = 'vendor' and q.id is not null then q.vendor_name else v_res end,
      'amount', q.amount, 'tally', v_named, 'turnout', v_total, 'quorum', p.quorum, 'flats', p.eligible)));
  perform private.notify_owners(w.society_id, 'Vote result: ' || w.title, v_msg, 'work-' || w.id);
  return v_res;
end $$;

create or replace function public.reissue_vendor_link(p_invite uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare i public.work_vendor_invites; w public.works; v_due timestamptz; v_tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select * into i from public.work_vendor_invites where id = p_invite for update;
  if not found then raise exception 'Invite not found.'; end if;
  w := private.work_locked(i.work_id);
  if not private.is_committee(w.society_id) then raise exception 'Only the committee invites vendors.'; end if;
  if i.used_at is not null or w.status <> 'quoting' or w.quotes_opened_at is not null then raise exception 'This vendor can no longer quote.'; end if;
  -- a link reissued near or after the deadline gets at least 2 more days; like inviting, this moves the deadline
  -- for every vendor who hasn't answered (amounts stay sealed until the quotes are opened, so nobody gains)
  v_due := greatest(w.quotes_due_at, now() + interval '2 days');
  if w.quotes_due_at is null or v_due > w.quotes_due_at then
    update public.works set quotes_due_at = v_due, updated_at = now() where id = w.id;
    update public.work_vendor_invites set expires_at = v_due where work_id = w.id and used_at is null;
  end if;
  update public.work_vendor_invites set token_hash = private.token_hash(v_tok) where id = i.id;
  perform private.log_event(w.society_id, 'work.vendor_link_reissued', 'work', w.id::text, jsonb_build_object('vendor', i.vendor_name, 'due', v_due));
  return jsonb_build_object('name', i.vendor_name, 'phone', i.vendor_phone, 'token', v_tok, 'due', v_due);
end $$;
