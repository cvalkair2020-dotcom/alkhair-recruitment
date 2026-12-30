-- Wathefni shortlisted candidates for company review.
-- Run after schema.sql and company-portal.sql in Supabase SQL Editor.
-- Companies receive only name, portrait, CV, position and experience.
-- Contact details, passport and full-body documents remain admin-only.

create table if not exists public.request_shortlist_candidates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.client_requests(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  company_decision text not null default 'pending'
    check (company_decision in ('pending','interview','accepted','rejected')),
  company_note text,
  assigned_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, application_id)
);
create index if not exists request_shortlist_company_idx on public.request_shortlist_candidates(company_id, request_id);
create index if not exists request_shortlist_application_idx on public.request_shortlist_candidates(application_id);

alter table public.request_shortlist_candidates enable row level security;
drop policy if exists "Admins manage shortlist assignments" on public.request_shortlist_candidates;
create policy "Admins manage shortlist assignments" on public.request_shortlist_candidates
for all to authenticated using (public.wazzifni_is_admin()) with check (public.wazzifni_is_admin());
drop policy if exists "Companies read their shortlist assignments" on public.request_shortlist_candidates;
create policy "Companies read their shortlist assignments" on public.request_shortlist_candidates
for select to authenticated using (
  exists (select 1 from public.companies c where c.id = request_shortlist_candidates.company_id
    and c.user_id = auth.uid() and c.status = 'approved')
);
grant select, insert, update, delete on public.request_shortlist_candidates to authenticated;
revoke all on public.request_shortlist_candidates from anon;

-- Deliberately restricted projection: no phone, email, DOB, passport,
-- full-body photo, candidate notes, or internal candidate status.
create or replace function public.company_get_my_shortlist()
returns table (
  assignment_id uuid, request_id uuid, request_job_title text, request_country text,
  full_name text, position text, experience_years integer, preferred_country text,
  cv_path text, portrait_path text, company_decision text, company_note text, assigned_at timestamptz
)
language sql security definer set search_path = public
as $$
  select sc.id, cr.id, cr.job_title, cr.destination_country,
    a.full_name, a.position, a.experience_years, a.preferred_country,
    a.cv_path, a.portrait_path, sc.company_decision, sc.company_note, sc.assigned_at
  from public.request_shortlist_candidates sc
  join public.client_requests cr on cr.id = sc.request_id
  join public.companies c on c.id = sc.company_id
  join public.applications a on a.id = sc.application_id
  where c.user_id = auth.uid() and c.status = 'approved' and c.id = cr.company_id
  order by sc.assigned_at desc;
$$;
revoke all on function public.company_get_my_shortlist() from public;
grant execute on function public.company_get_my_shortlist() to authenticated;

create or replace function public.company_update_shortlist_decision(
  p_assignment_id uuid, p_decision text, p_note text default null
) returns boolean
language plpgsql security definer set search_path = public
as $$
declare v_company_id uuid;
begin
  if p_decision not in ('pending','interview','accepted','rejected') then raise exception 'Invalid shortlist decision'; end if;
  if length(coalesce(p_note,'')) > 1000 then raise exception 'Note must be 1000 characters or fewer'; end if;
  select c.id into v_company_id from public.companies c
    where c.user_id = auth.uid() and c.status = 'approved';
  if v_company_id is null then raise exception 'Approved company account required'; end if;
  update public.request_shortlist_candidates sc
    set company_decision = p_decision, company_note = nullif(trim(coalesce(p_note,'')), ''), updated_at = now()
    where sc.id = p_assignment_id and sc.company_id = v_company_id
      and exists (select 1 from public.client_requests cr where cr.id = sc.request_id and cr.company_id = v_company_id);
  if not found then raise exception 'Shortlist assignment not found for this company'; end if;
  return true;
end;
$$;
revoke all on function public.company_update_shortlist_decision(uuid,text,text) from public;
grant execute on function public.company_update_shortlist_decision(uuid,text,text) to authenticated;

-- Storage policy helper runs with definer privileges so the company cannot
-- query the protected applications table directly.
create or replace function public.company_can_read_shortlisted_file(p_object_name text)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.request_shortlist_candidates sc
    join public.client_requests cr on cr.id = sc.request_id
    join public.companies c on c.id = sc.company_id
    join public.applications a on a.id = sc.application_id
    where c.user_id = auth.uid() and c.status = 'approved' and cr.company_id = c.id
      and (a.cv_path = p_object_name or a.portrait_path = p_object_name)
  );
$$;
revoke all on function public.company_can_read_shortlisted_file(text) from public;
grant execute on function public.company_can_read_shortlisted_file(text) to authenticated;

drop policy if exists "Companies can read only shortlisted CV and portrait" on storage.objects;
create policy "Companies can read only shortlisted CV and portrait"
on storage.objects for select to authenticated
using (bucket_id = 'candidate-private' and public.company_can_read_shortlisted_file(name));
