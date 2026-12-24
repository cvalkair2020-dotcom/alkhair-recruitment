-- Wathefni visitor counter: run once in Supabase SQL Editor.
-- Stores daily aggregate counts only; no names, IP addresses or candidate data.
create table if not exists public.wathefni_daily_visitors (
  visit_date date primary key,
  visits bigint not null default 0 check (visits >= 0),
  updated_at timestamptz not null default now()
);

alter table public.wathefni_daily_visitors enable row level security;

drop policy if exists "Admins can read visitor statistics" on public.wathefni_daily_visitors;
create policy "Admins can read visitor statistics"
on public.wathefni_daily_visitors
for select to authenticated
using (public.wazzifni_is_admin());

create or replace function public.record_wathefni_visit(p_visit_date date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_visit_date is distinct from (now() at time zone 'Africa/Tunis')::date then
    raise exception 'Invalid visit date';
  end if;

  insert into public.wathefni_daily_visitors (visit_date, visits)
  values (p_visit_date, 1)
  on conflict (visit_date)
  do update set visits = public.wathefni_daily_visitors.visits + 1,
                updated_at = now();
end;
$$;

revoke all on function public.record_wathefni_visit(date) from public;
grant execute on function public.record_wathefni_visit(date) to anon, authenticated;
grant select on public.wathefni_daily_visitors to authenticated;
