-- Allow authenticated Wazzifni administrators to permanently delete candidate records.
-- Run this once in the Supabase SQL Editor for the existing project.
drop policy if exists "Admins can delete applications" on public.applications;
create policy "Admins can delete applications"
on public.applications for delete to authenticated
using (public.wazzifni_is_admin());
