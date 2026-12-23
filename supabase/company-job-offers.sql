-- Company-submitted job offers for Wazzifni.
-- Run after schema.sql and company-portal.sql.
create table if not exists public.company_job_offers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  title_ar text not null,
  title_en text not null,
  country_ar text not null,
  country_en text not null,
  salary_ar text,
  salary_en text,
  vacancies integer not null default 1 check (vacancies between 1 and 500),
  details_ar text,
  details_en text,
  status text not null default 'pending'
    check (status in ('pending','preparing','published','rejected')),
  published_job_id uuid references public.jobs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.company_job_offers enable row level security;
drop policy if exists "Companies read own job offers" on public.company_job_offers;
create policy "Companies read own job offers"
on public.company_job_offers for select to authenticated
using (public.wazzifni_is_admin() or exists (
  select 1 from public.companies c where c.id=company_id and c.user_id=auth.uid()
));
drop policy if exists "Approved companies submit job offers" on public.company_job_offers;
create policy "Approved companies submit job offers"
on public.company_job_offers for insert to authenticated
with check (
  status='pending' and published_job_id is null and exists (
    select 1 from public.companies c
    where c.id=company_id and c.user_id=auth.uid() and c.status='approved'
  )
);
drop policy if exists "Admins manage company job offers" on public.company_job_offers;
create policy "Admins manage company job offers"
on public.company_job_offers for all to authenticated
using (public.wazzifni_is_admin())
with check (public.wazzifni_is_admin());
grant select, insert, update on public.company_job_offers to authenticated;

create or replace function public.wazzifni_publish_company_job_offer(p_offer_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  offer public.company_job_offers%rowtype;
  new_job_id uuid;
begin
  if not public.wazzifni_is_admin() then
    raise exception 'Admin access required';
  end if;
  select * into offer from public.company_job_offers
    where id=p_offer_id for update;
  if not found then raise exception 'Offer not found'; end if;
  if offer.status='published' and offer.published_job_id is not null then
    return offer.published_job_id;
  end if;
  if offer.status='rejected' then raise exception 'Rejected offers cannot be published'; end if;

  insert into public.jobs (
    title_ar,title_en,country_ar,country_en,salary_ar,salary_en,
    details_ar,details_en,vacancies,is_active
  ) values (
    offer.title_ar,offer.title_en,offer.country_ar,offer.country_en,
    offer.salary_ar,offer.salary_en,offer.details_ar,offer.details_en,
    offer.vacancies,true
  ) returning id into new_job_id;

  update public.company_job_offers
    set status='published',published_job_id=new_job_id,updated_at=now()
    where id=p_offer_id;
  return new_job_id;
end;
$$;
revoke all on function public.wazzifni_publish_company_job_offer(uuid) from public, anon;
grant execute on function public.wazzifni_publish_company_job_offer(uuid) to authenticated;
