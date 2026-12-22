-- Wazzifni / منصة وظفني
-- Run this entire script in Supabase SQL Editor for a NEW project.
-- Keep candidate documents in a PRIVATE bucket. Never make this bucket public.

create extension if not exists pgcrypto;

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  country_ar text not null,
  country_en text not null,
  salary_ar text,
  salary_en text,
  details_ar text,
  details_en text,
  vacancies integer not null default 1 check (vacancies > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  nationality text not null,
  date_of_birth date,
  phone text not null,
  email text,
  position text not null,
  experience_years integer check (experience_years is null or experience_years between 0 and 60),
  preferred_country text,
  notes text,
  cv_path text,
  portrait_path text,
  full_body_path text,
  passport_path text,
  status text not null default 'submitted'
    check (status in ('submitted','reviewing','interview_accepted','rejected','selected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.wazzifni_is_admin()
returns boolean
language sql stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

alter table public.jobs enable row level security;
alter table public.applications enable row level security;

drop policy if exists "Anyone can read active jobs" on public.jobs;
create policy "Anyone can read active jobs"
on public.jobs for select to anon, authenticated
using (is_active = true or public.wazzifni_is_admin());

drop policy if exists "Admins can insert jobs" on public.jobs;
create policy "Admins can insert jobs"
on public.jobs for insert to authenticated
with check (public.wazzifni_is_admin());

drop policy if exists "Admins can update jobs" on public.jobs;
create policy "Admins can update jobs"
on public.jobs for update to authenticated
using (public.wazzifni_is_admin())
with check (public.wazzifni_is_admin());

drop policy if exists "Admins can delete jobs" on public.jobs;
create policy "Admins can delete jobs"
on public.jobs for delete to authenticated
using (public.wazzifni_is_admin());

drop policy if exists "Public can submit applications only" on public.applications;
create policy "Public can submit applications only"
on public.applications for insert to anon, authenticated
with check (status = 'submitted');

drop policy if exists "Admins can read applications" on public.applications;
create policy "Admins can read applications"
on public.applications for select to authenticated
using (public.wazzifni_is_admin());

drop policy if exists "Admins can update applications" on public.applications;
create policy "Admins can update applications"
on public.applications for update to authenticated
using (public.wazzifni_is_admin())
with check (public.wazzifni_is_admin());

-- Private file bucket: 10 MB per file; allow only common document/image formats.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-private',
  'candidate-private',
  false,
  10485760,
  array['application/pdf','image/jpeg','image/png','image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Applicants can upload private documents" on storage.objects;
create policy "Applicants can upload private documents"
on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'candidate-private'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
);

drop policy if exists "Admins can read private documents" on storage.objects;
create policy "Admins can read private documents"
on storage.objects for select to authenticated
using (bucket_id = 'candidate-private' and public.wazzifni_is_admin());

drop policy if exists "Admins can delete private documents" on storage.objects;
create policy "Admins can delete private documents"
on storage.objects for delete to authenticated
using (bucket_id = 'candidate-private' and public.wazzifni_is_admin());

-- Example starter vacancies. Edit or remove these after setup.
insert into public.jobs (title_ar,title_en,country_ar,country_en,salary_ar,salary_en,details_ar,details_en,vacancies)
values
('نادل / نادلة','Waiter / Waitress','السعودية','Saudi Arabia','يحدد لاحقاً','To be confirmed','خبرة في المطاعم ومستوى متوسط في الإنجليزية.','Restaurant experience and intermediate English preferred.',5),
('فني تكييف','AC Technician','قطر','Qatar','يحدد لاحقاً','To be confirmed','خبرة في صيانة أجهزة التكييف.','Experience in air-conditioning maintenance required.',2),
('سائق تاكسي','Taxi Driver','الإمارات','United Arab Emirates','راتب + عمولة','Salary + commission','رخصة سياقة وخبرة في التعامل مع الحرفاء.','Driving licence and customer service experience.',4)
on conflict do nothing;
