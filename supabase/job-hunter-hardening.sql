-- WAZZIFNI JOB HUNTER hardening migration
-- Run AFTER supabase/job-hunter.sql.
-- This function reserves an outbound message atomically so concurrent workers
-- cannot exceed the daily cap or send twice to the same company.
-- Sending remains disabled until provider credentials and a verified sender are configured.

create or replace function public.wazzifni_job_hunter_reserve_send(
  p_company_id uuid,
  p_run_id uuid,
  p_subject text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_enabled boolean;
  v_cooldown integer;
  v_email text;
  v_status text;
  v_count integer;
  v_outbox_id uuid;
begin
  -- Serialize reservations globally; the daily limit is intentionally small.
  perform pg_advisory_xact_lock(hashtext('wazzifni_job_hunter_daily_outbox'));

  select enabled, daily_send_limit, min_days_between_company_emails
    into v_enabled, v_limit, v_cooldown
  from public.job_hunter_settings
  where id = true;

  if not coalesce(v_enabled, false) then
    raise exception 'JOB_HUNTER_DISABLED';
  end if;

  select public_business_email, status
    into v_email, v_status
  from public.job_hunter_companies
  where id = p_company_id
  for update;

  if v_email is null then
    raise exception 'COMPANY_NOT_FOUND';
  end if;

  if v_status in ('do_not_contact','not_interested','invalid') then
    raise exception 'COMPANY_BLOCKED';
  end if;

  if lower(split_part(v_email, '@', 2)) = any (array['gmail.com','yahoo.com','hotmail.com','outlook.com','icloud.com','aol.com']) then
    raise exception 'PERSONAL_EMAIL_NOT_ALLOWED';
  end if;

  select count(*) into v_count
  from public.job_hunter_outbox
  where created_at >= date_trunc('day', now())
    and status in ('queued','sending','sent');

  if v_count >= v_limit then
    raise exception 'DAILY_SEND_LIMIT_REACHED';
  end if;

  if exists (
    select 1 from public.job_hunter_outbox
    where company_id = p_company_id
      and status in ('queued','sending','sent','replied')
      and created_at > now() - make_interval(days => v_cooldown)
  ) then
    raise exception 'COMPANY_COOLDOWN_ACTIVE';
  end if;

  insert into public.job_hunter_outbox
    (company_id, run_id, recipient_email, subject, body, status)
  values
    (p_company_id, p_run_id, v_email, p_subject, p_body, 'queued')
  returning id into v_outbox_id;

  return v_outbox_id;
end;
$$;

revoke all on function public.wazzifni_job_hunter_reserve_send(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.wazzifni_job_hunter_reserve_send(uuid,uuid,text,text) to service_role;

comment on function public.wazzifni_job_hunter_reserve_send(uuid,uuid,text,text) is
'Atomically reserves one professional outreach email, enforcing enabled state, daily cap, cooldown, and do-not-contact exclusions. Service role only.';
