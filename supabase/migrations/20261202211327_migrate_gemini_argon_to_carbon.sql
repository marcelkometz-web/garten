-- Google Argon -> Carbon, effective 2026-12-15. Keep disabled models disabled.
-- No credentials, account permissions, provider defaults, or request limits change.
-- Existing function permissions are preserved by CREATE OR REPLACE.
begin;

CREATE OR REPLACE FUNCTION rg_private.rg_admin_console(unlock_token text, action text, payload jsonb DEFAULT '{}'::jsonb, target_id uuid DEFAULT NULL::uuid, expected_version integer DEFAULT NULL::integer, page_number integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); admin rg_private.rg_administration; settings rg_private.rg_app_settings; rows jsonb; value jsonb; p text; model text; catalogue jsonb:='{"gemini":["gemini-3.1-flash-lite","gemini-3.1-pro-preview","gemini-3.8-flash","gemini-4-carbon"],"openai":["gpt-5.4-mini","gpt-5.5","gpt-6-astra"]}';begin
 select * into admin from rg_private.rg_administration where user_id=uid for update;
 if not found or unlock_token is null or unlock_token!~'^[a-f0-9]{64}$' or admin.token_hash is null or admin.expires_at<=now() or admin.token_hash<>encode(extensions.digest(unlock_token,'sha256'),'hex') then raise exception 'Bitte deinen persönlichen Adminbereich erneut entsperren.' using errcode='42501';end if;
 if action='status' then
  select to_jsonb(s)-'singleton' into value from rg_private.rg_app_settings s where singleton;
  select coalesce(jsonb_agg(user_id),'[]') into rows from rg_private.rg_blocked_users;
  -- Old open admin tabs still see their Argon checkbox as the same permission.
  if (value->'models'->'gemini') ? 'gemini-4-carbon' then
   value:=jsonb_set(value,'{models,gemini}',(value->'models'->'gemini') || '["gemini-4-argon"]'::jsonb);
  end if;
  return jsonb_build_object('settings',value,'blocked_users',rows);
 elsif action='save_settings' then
  select * into settings from rg_private.rg_app_settings where singleton for update;
  if expected_version is distinct from settings.version then raise exception 'Die Einstellungen wurden inzwischen geändert. Bitte neu öffnen und vergleichen.' using errcode='40001';end if;
  if jsonb_typeof(payload)<>'object' or (select count(*) from jsonb_object_keys(payload))<>6 or jsonb_typeof(payload->'public_profiles_enabled') is distinct from 'boolean' or jsonb_typeof(payload->'forum_enabled') is distinct from 'boolean' or jsonb_typeof(payload->'ai_enabled') is distinct from 'boolean' or jsonb_typeof(payload->'models') is distinct from 'object' or (payload->>'ai_hour_limit')!~'^[0-9]+$' or (payload->>'ai_day_limit')!~'^[0-9]+$' then raise exception 'Ungültige App-Einstellungen.' using errcode='22023';end if;
  -- Save one canonical permission, even when an older admin tab sends Argon.
  if jsonb_typeof(payload->'models'->'gemini')='array' then
   payload:=jsonb_set(payload,'{models,gemini}',(
    select coalesce(jsonb_agg(id order by first_position),'[]'::jsonb) from (
     select case when entry='gemini-4-argon' then 'gemini-4-carbon' else entry end as id,min(position) as first_position
     from jsonb_array_elements_text(payload->'models'->'gemini') with ordinality as choices(entry,position)
     group by 1
    ) normalized
   ));
  end if;
  foreach p in array array['gemini','openai'] loop
   if jsonb_typeof(payload->'models'->p) is distinct from 'array' or jsonb_array_length(payload->'models'->p)>10 then raise exception 'Ungültige Modellauswahl.';end if;
   for model in select jsonb_array_elements_text(payload->'models'->p) loop if not (catalogue->p)?model then raise exception 'Unbekanntes KI-Modell.';end if;end loop;
  end loop;
  update rg_private.rg_app_settings set version=version+1,public_profiles_enabled=(payload->>'public_profiles_enabled')::boolean,forum_enabled=(payload->>'forum_enabled')::boolean,ai_enabled=(payload->>'ai_enabled')::boolean,ai_hour_limit=(payload->>'ai_hour_limit')::integer,ai_day_limit=(payload->>'ai_day_limit')::integer,models=payload->'models' where singleton;
  perform rg_private.rg_log_admin('app_settings_changed',null,payload);
  return jsonb_build_object('saved',true);
 elsif action in ('block','unblock') then
  if target_id is null or not exists(select 1 from auth.users where id=target_id) then raise exception 'Konto nicht verfügbar.';end if;
  if target_id=uid or exists(select 1 from rg_private.rg_administration where user_id=target_id) then raise exception 'Das persönliche Betreiberkonto kann hier nicht gesperrt werden.';end if;
  perform 1 from public.rg_members where user_id=target_id for update;
  if action='block' then
   insert into rg_private.rg_blocked_users(user_id) values(target_id) on conflict do nothing;
   delete from rg_private.rg_calendar_subscriptions where user_id=target_id;
   update rg_private.rg_invitations set state='revoked' where user_id=target_id and state in ('reserved','sent');
  else delete from rg_private.rg_blocked_users where user_id=target_id;end if;
  perform rg_private.rg_log_admin('account_'||action,target_id);
  return jsonb_build_object('updated',true);
 elsif action='audit' then
  if page_number is null or page_number not between 0 and 10000 then raise exception 'Ungültige Protokollseite.';end if;
  select coalesce(jsonb_agg(to_jsonb(row)),'[]') into rows from (select l.id,l.created_at,l.actor_id,l.target_id,l.action,l.details from rg_private.rg_audit_log l order by l.created_at desc,l.id desc limit 21 offset page_number*20) row;
  return jsonb_build_object('entries',rows);
 elsif action='system' then
  select coalesce(jsonb_agg(jsonb_build_object('bucket',bucket_id,'objects',objects,'bytes',bytes)),'[]') into rows from (
   select bucket_id,count(*) as objects,sum(case when metadata->>'size'~'^[0-9]{1,15}$' then (metadata->>'size')::bigint else 0 end) as bytes from storage.objects where bucket_id in ('rg-garden-photos','rg-profile-photos','rg-public-profile-photos') group by bucket_id
  ) s;
  return jsonb_build_object('server_time',now(),'users',(select count(*) from auth.users),'gardens',(select count(*) from public.rg_families),'storage',rows,'ai_requests_last_24h_windows',coalesce((select sum(day_requests) from public.rg_ai_usage where day_started>now()-interval '24 hours'),0));
 end if;
 raise exception 'Unbekannte Verwaltungsaktion.' using errcode='22023';
end$function$;

update rg_private.rg_app_settings s
set models=jsonb_set(s.models,'{gemini}',(
 select coalesce(jsonb_agg(id order by first_position),'[]'::jsonb) from (
  select case when entry='gemini-4-argon' then 'gemini-4-carbon' else entry end as id,min(position) as first_position
  from jsonb_array_elements_text(s.models->'gemini') with ordinality as choices(entry,position)
  group by 1
 ) normalized
)),version=version+1
where singleton and (models->'gemini') ? 'gemini-4-argon';

commit;

