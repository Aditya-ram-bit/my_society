-- 18: the work page shows its payment voucher (number, payee, amount, who prepared, who confirmed, when).
-- Same as migration 16's work_detail, plus 'voucher'. Every member who can see the work can see this;
-- payment_vouchers is already readable to them (can_see).
create or replace function public.work_detail(p_work uuid)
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
        'shortlisted', q.shortlisted, 'submitted_at', q.submitted_at) order by q.amount) from public.work_quotes q where q.work_id = w.id) end,
    'voucher', (select jsonb_build_object('no', pv.voucher_no, 'payee', pv.payee, 'amount', pv.amount, 'at', pv.created_at,
        'prepared_by', private.name_of(pv.prepared_by), 'approved_by', private.name_of(pv.approved_by))
      from public.payment_vouchers pv where pv.work_id = w.id order by pv.created_at desc limit 1));
end $$;
