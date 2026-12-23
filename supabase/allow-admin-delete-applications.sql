-- Allow the signed-in administrator to delete candidate rows and private documents.
-- Run this once in the existing Supabase project SQL Editor.

grant delete on table public.applications to authenticated;

drop policy if exists "Admins can delete applications" on public.applications;
create policy "Admins can delete applications"
on public.applications for delete to authenticated
using (public.wazzifni_is_admin());

drop policy if exists "Admins can delete private documents" on storage.objects;
create policy "Admins can delete private documents"
on storage.objects for delete to authenticated
using (
  bucket_id = 'candidate-private'
  and public.wazzifni_is_admin()
);
