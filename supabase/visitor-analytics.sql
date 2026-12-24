-- Wathefni visitor counter: run once in Supabase SQL Editor.
-- Stores random browser IDs and dates only; no names, emails or IP addresses.
create table if not exists public.wathefni_visitors (
  visitor_id uuid not null,
  visit_date date not null,
  created_at timestamptz not null default now(),
  primary key (visitor_id, visit_date)
);

alter table public.wathefni_visitors enable row level security;

drop policy if exists "Admins can read visitor statistics" on public.wathefni_visitors;
create policy "Admins can read visitor statistics"
on public.wathefni_visitors
for select to authenticated
using (public.wazzifni_is_admin());

create or replace function public.record_wathefni_visit(
  p_visitor_id uuid,
  p_visit_date date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_visit_date is distinct from (now() at time zone 'Africa/Tunis')::date then
    raise exception 'Invalid visit date';
  end if;
  if p_visitor_id is null then
    raise exception 'Visitor ID is required';
  end if;

  insert into public.wathefni_visitors (visitor_id, visit_date)
  values (p_visitor_id, p_visit_date)
  on conflict (visitor_id, visit_date) do nothing;
end;
$$;

revoke all on function public.record_wathefni_visit(uuid, date) from public;
grant execute on function public.record_wathefni_visit(uuid, date) to anon, authenticated;
grant select on public.wathefni_visitors to authenticated;
