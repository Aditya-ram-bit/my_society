-- Supabase loads pg_safeupdate for API (PostgREST) requests, which refuses DELETE without WHERE,
-- so demo_reset() failed when the app called it ("DELETE requires a WHERE clause").
-- Only change: "where true" on the nine whole-table deletes. Made by Claude Code with Aditya's OK, 2 Dec 2026.
CREATE OR REPLACE FUNCTION public.demo_reset()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not private.is_staff() and session_user <> 'postgres' then raise exception 'Only the MySociety team can reset the demo.'; end if;
  perform set_config('app.demo_reset', 'on', true);
  delete from public.ledger_entries where demo and reverses is not null;
  delete from public.ledger_entries where demo;
  perform set_config('app.demo_reset', 'off', true);
  delete from public.bank_lines where true;
  delete from public.payments where true;
  delete from public.staff_requests where true;
  delete from public.code_inbox where true;
  delete from public.handover_codes where true;
  delete from public.handover_approvals where true;
  delete from public.handovers where true;
  delete from public.elections where true;
  delete from public.notifications where true;
  delete from public.bill_decisions where demo;
  update public.bills set status = seed_status where status <> seed_status;
  delete from public.committee_posts where source = 'handover';
  update public.committee_posts set active = true, term_end = null where source = 'seed' and not active;
  perform private.link_auth_users();
  perform private.log_event('vv', 'demo.reset', 'demo', null, '{}');
  perform private.seed_scenario();
  return jsonb_build_object('ok', true, 'at', now());
end $function$;
