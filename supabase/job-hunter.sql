-- WAZZIFNI JOB HUNTER
-- Run after the existing supabase/schema.sql.
-- All records are private to administrators. No candidate data is accessed.

create table if not exists public.job_hunter_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  daily_send_limit integer not null default 5 check (daily_send_limit between 1 and 10),
  min_days_between_company_emails integer not null default 30 check (min_days_between_company_emails between 7 and 365),
  allowed_countries text[] not null default array['Saudi Arabia','United Arab Emirates','Qatar','Kuwait','Bahrain','Oman'],
  allowed_categories text[] not null default array['hotel','restaurant','airport','cafe','salon','logistics','maintenance','retail'],
  sender_name text not null default 'Alkair Recruitment',
  sender_email text not null default 'cv.alkair2020@gmail.com',
  updated_at timestamptz not null default now()
);

insert into public.job_hunter_settings (id) values (true)
on conflict (id) do nothing;

create table if not exists public.job_hunter_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running','completed','failed')),
  sources_checked integer not null default 0,
  opportunities_found integer not null default 0,
  companies_added integer not null default 0,
  emails_sent integer not null default 0,
  error_message text
);

create table if not exists public.job_hunter_companies (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  country text not null,
  category text,
  official_website text,
  public_business_email text not null,
  email_domain text generated always as (lower(split_part(public_business_email,'@',2))) stored,
  contact_page_url text,
  source_url text not null,
  source_title text,
  source_published_at timestamptz,
  source_verified_at timestamptz not null default now(),
  verification_note text,
  status text not null default 'new' check (status in ('new','contacted','replied','interested','not_interested','do_not_contact','invalid')),
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint job_hunter_company_email_format check (public_business_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$')
);

create unique index if not exists job_hunter_unique_email
on public.job_hunter_companies (lower(public_business_email));

create table if not exists public.job_hunter_opportunities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.job_hunter_companies(id) on delete set null,
  title text not null,
  country text not null,
  category text,
  description text,
  source_url text not null unique,
  published_at timestamptz,
  discovered_at timestamptz not null default now(),
  is_current boolean not null default true
);

create table if not exists public.job_hunter_outbox (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.job_hunter_companies(id) on delete restrict,
  run_id uuid references public.job_hunter_runs(id) on delete set null,
  recipient_email text not null,
  subject text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued','sending','sent','failed','skipped','replied')),
  provider_message_id text,
  error_message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists job_hunter_outbox_status_created
on public.job_hunter_outbox(status, created_at);

create index if not exists job_hunter_opportunities_country_date
on public.job_hunter_opportunities(country, discovered_at desc);

-- A company may only receive one outreach email within the configured cooldown.
create or replace function public.wazzifni_job_hunter_can_send(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((select enabled from public.job_hunter_settings where id = true), false)
    and exists (
      select 1 from public.job_hunter_companies c
      where c.id = p_company_id
        and c.status not in ('do_not_contact','not_interested','invalid')
        and c.public_business_email not ilike '%@gmail.com'
        and c.public_business_email not ilike '%@yahoo.%'
        and c.public_business_email not ilike '%@hotmail.%'
        and c.public_business_email not ilike '%@outlook.%'
        and (
          c.last_contacted_at is null
          or c.last_contacted_at < now() - make_interval(days =>
            (select min_days_between_company_emails from public.job_hunter_settings where id = true)
          )
        )
    )
    and not exists (
      select 1 from public.job_hunter_outbox o
      where o.company_id = p_company_id
        and o.status in ('queued','sending','sent','replied')
        and o.created_at > now() - interval '30 days'
    );
$$;

alter table public.job_hunter_settings enable row level security;
alter table public.job_hunter_runs enable row level security;
alter table public.job_hunter_companies enable row level security;
alter table public.job_hunter_opportunities enable row level security;
alter table public.job_hunter_outbox enable row level security;

drop policy if exists "Admins manage job hunter settings" on public.job_hunter_settings;
create policy "Admins manage job hunter settings" on public.job_hunter_settings
for all to authenticated using (public.wazzifni_is_admin()) with check (public.wazzifni_is_admin());

drop policy if exists "Admins manage job hunter runs" on public.job_hunter_runs;
create policy "Admins manage job hunter runs" on public.job_hunter_runs
for all to authenticated using (public.wazzifni_is_admin()) with check (public.wazzifni_is_admin());

drop policy if exists "Admins manage job hunter companies" on public.job_hunter_companies;
create policy "Admins manage job hunter companies" on public.job_hunter_companies
for all to authenticated using (public.wazzifni_is_admin()) with check (public.wazzifni_is_admin());

drop policy if exists "Admins manage job hunter opportunities" on public.job_hunter_opportunities;
create policy "Admins manage job hunter opportunities" on public.job_hunter_opportunities
for all to authenticated using (public.wazzifni_is_admin()) with check (public.wazzifni_is_admin());

drop policy if exists "Admins manage job hunter outbox" on public.job_hunter_outbox;
create policy "Admins manage job hunter outbox" on public.job_hunter_outbox
for all to authenticated using (public.wazzifni_is_admin()) with check (public.wazzifni_is_admin());

revoke all on public.job_hunter_settings, public.job_hunter_runs,
  public.job_hunter_companies, public.job_hunter_opportunities,
  public.job_hunter_outbox from anon, authenticated;
grant select, insert, update, delete on public.job_hunter_settings,
  public.job_hunter_runs, public.job_hunter_companies,
  public.job_hunter_opportunities, public.job_hunter_outbox to authenticated;
grant execute on function public.wazzifni_job_hunter_can_send(uuid) to authenticated;

comment on table public.job_hunter_companies is
'Business contact details sourced from publicly published professional contact pages. Never store candidate data here.';
comment on table public.job_hunter_outbox is
'Outbound business outreach log. Automatic sending must obey job_hunter_settings and unsubscribe/do-not-contact status.';
