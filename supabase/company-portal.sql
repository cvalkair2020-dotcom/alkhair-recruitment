-- Wazzifni company portal: isolated client requests, with no candidate access.
-- Run once in Supabase SQL Editor after the existing schema.sql.

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  company_name text not null,
  country text not null,
  contact_name text not null,
  contact_phone text not null,
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  created_at timestamptz not null default now()
);

create table if not exists public.client_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_title text not null,
  destination_country text not null,
  workers_count integer not null check (workers_count between 1 and 500),
  salary_offer text,
  requirements text,
  status text not null default 'received'
    check (status in ('received','under_review','awaiting_details','quoted','in_progress','completed','closed')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.companies enable row level security;
alter table public.client_requests enable row level security;

drop policy if exists "Company user can create own company" on public.companies;
create policy "Company user can create own company"
on public.companies for insert to authenticated
with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "Company user can read own company" on public.companies;
create policy "Company user can read own company"
on public.companies for select to authenticated
using (user_id = auth.uid() or public.wazzifni_is_admin());

drop policy if exists "Admins manage companies" on public.companies;
create policy "Admins manage companies"
on public.companies for all to authenticated
using (public.wazzifni_is_admin())
with check (public.wazzifni_is_admin());

drop policy if exists "Approved or pending companies can submit own requests" on public.client_requests;
create policy "Companies can submit requests"
on public.client_requests for insert to authenticated
with check (
  exists (
    select 1 from public.companies c
    where c.id = company_id and c.user_id = auth.uid()
      and c.status in ('pending','approved')
  )
  and status = 'received' and admin_note is null
);

drop policy if exists "Companies can read own requests" on public.client_requests;
create policy "Companies can read own requests"
on public.client_requests for select to authenticated
using (
  public.wazzifni_is_admin()
  or exists (
    select 1 from public.companies c
    where c.id = company_id and c.user_id = auth.uid()
  )
);

drop policy if exists "Admins manage client requests" on public.client_requests;
create policy "Admins manage client requests"
on public.client_requests for all to authenticated
using (public.wazzifni_is_admin())
with check (public.wazzifni_is_admin());

grant select, insert on public.companies to authenticated;
grant select, insert on public.client_requests to authenticated;

-- Deliberately no policies or grants here for companies to access applications
-- or storage.objects in candidate-private. Candidate data remains admin-only.
