-- 09_passkey_fingerprint
-- Supabase's hosted service has WebAuthn as a second sign-in step switched off, with no setting to turn it on
-- (the app got "MFA enroll is disabled for WebAuthn"). Its supported route is Passkeys (Authentication, Passkeys),
-- switched on 2 Dec 2026 by Claude Code with Aditya's OK: display name MySociety, site ID localhost,
-- origins http://localhost:8765 to 8768. When the app moves to its https address the site ID must change with it.
--
-- So the fingerprint check before Hand over is now a passkey sign-in in the last 5 minutes:
--  * fresh_fingerprint(): the caller's token (signed by Supabase Auth, so it can't be forged in the browser) has a
--    passkey or WebAuthn entry in amr from the last 5 minutes. hand_over() still checks the caller is the outgoing
--    holder, so a passkey of another account can't move this post.
--  * has_fingerprint(), fingerprint_usable_from() and the log-and-tell trigger now read auth.webauthn_credentials.

create or replace function private.fresh_fingerprint() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end) a
                  where (a ->> 'method' like '%passkey%' or a ->> 'method' like '%webauthn%')
                    and to_timestamp((a ->> 'timestamp')::double precision) > now() - interval '5 minutes')
$$;

create or replace function private.has_fingerprint() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.webauthn_credentials c where c.user_id = auth.uid())
$$;

create or replace function private.fingerprint_usable_from(soc text) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select nullif(greatest(max(c.created_at) + make_interval(hours => coalesce((select s.new_factor_wait_hours from public.society_settings s where s.society_id = soc), 24)), now()), now())
    from auth.webauthn_credentials c where c.user_id = auth.uid()
$$;

-- Setting up or removing a passkey: written in the person's societies' logs, and the person is told
create or replace function private.on_fingerprint_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_added boolean; v_user uuid; v_device text; v_p uuid; v_soc text;
begin
  begin
    if tg_op = 'DELETE' then v_added := false; v_user := old.user_id; v_device := old.friendly_name;
    else v_added := true; v_user := new.user_id; v_device := new.friendly_name;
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

drop trigger if exists on_fingerprint_change on auth.mfa_factors;
create trigger on_fingerprint_change after insert or delete on auth.webauthn_credentials
  for each row execute function private.on_fingerprint_change();

revoke all on function private.fresh_fingerprint() from public, anon, authenticated, service_role;
revoke all on function private.has_fingerprint() from public, anon, authenticated, service_role;
revoke all on function private.fingerprint_usable_from(text) from public, anon, authenticated, service_role;
revoke all on function private.on_fingerprint_change() from public, anon, authenticated, service_role;
