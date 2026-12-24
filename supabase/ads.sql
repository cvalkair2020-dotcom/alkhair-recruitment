-- Wazzifni advertisements: admin-managed sponsored placements.
-- Run this once in Supabase SQL Editor. Public visitors can read active ads
-- only while they are within their scheduled display window.

create table if not exists public.advertisements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  advertiser text not null check (char_length(advertiser) between 2 and 120),
  image_url text not null check (image_url ~* '^https://'),
  target_url text not null check (target_url ~* '^https://'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending','active','paused','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint advertisement_dates_valid check (ends_at > starts_at)
);

create index if not exists advertisements_public_schedule_idx
  on public.advertisements (status, starts_at, ends_at);

alter table public.advertisements enable row level security;

drop policy if exists "Public can read currently active advertisements" on public.advertisements;
create policy "Public can read currently active advertisements"
on public.advertisements for select to anon, authenticated
using (
  status = 'active'
  and starts_at <= now()
  and ends_at >= now()
);

drop policy if exists "Admins can read all advertisements" on public.advertisements;
create policy "Admins can read all advertisements"
on public.advertisements for select to authenticated
using (public.wazzifni_is_admin());

drop policy if exists "Admins can insert advertisements" on public.advertisements;
create policy "Admins can insert advertisements"
on public.advertisements for insert to authenticated
with check (public.wazzifni_is_admin());

drop policy if exists "Admins can update advertisements" on public.advertisements;
create policy "Admins can update advertisements"
on public.advertisements for update to authenticated
using (public.wazzifni_is_admin())
with check (public.wazzifni_is_admin());

drop policy if exists "Admins can delete advertisements" on public.advertisements;
create policy "Admins can delete advertisements"
on public.advertisements for delete to authenticated
using (public.wazzifni_is_admin());

grant select on public.advertisements to anon, authenticated;
grant insert, update, delete on public.advertisements to authenticated;
