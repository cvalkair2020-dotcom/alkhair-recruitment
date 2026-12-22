# منصة وظفني | Wazzifni Platform

Bilingual Arabic/English recruitment website for Alkair Recruitment. The repository currently contains the public-facing prototype and secure-backend setup materials.

## Free-first architecture

- Static hosting: GitHub Pages (free for public repositories, subject to GitHub plan and usage rules).
- Database, authentication and private document storage: Supabase Free tier (subject to its current quotas and inactivity/retention rules).
- No paid domain is required; use the free hosting URL.
- Never commit passwords, service-role keys, passport images, CVs, or applicant data to this repository.

## Important current status

The current `index.html` is a front-end prototype. Its application form does **not** submit data, its admin panel is **not** authenticated, and its sample jobs are demo content. Do not use it to collect real candidate documents yet.

## Prepare the secure backend

1. Create a Supabase project on its free tier.
2. Open **SQL Editor**, paste and run all of `supabase/schema.sql`.
3. In **Authentication → Users**, create the administrator account using a private company email and a strong unique password.
4. In SQL Editor, assign the admin role to that exact account (replace the email):
   ```sql
   update auth.users
   set raw_app_meta_data =
     coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'YOUR_ADMIN_EMAIL';
   ```
   Sign out and sign in again after changing the role so the new JWT includes the admin claim.
5. In **Project Settings → API**, copy the Project URL and the **anon/publishable** key only. These are intended for browser use with Row Level Security enabled. Never put the `service_role` key in browser code or this repository.
6. The website still needs its Supabase client integration and configuration before real submissions/admin operations can be enabled. Do not collect real passports until that implementation has been tested.

## Security design in schema.sql

- Public visitors can read active vacancies and submit a new application.
- Public visitors cannot read the applications table.
- Only authenticated users with server-controlled `app_metadata.role = admin` can view/update applications and manage jobs.
- Candidate files go into a **private** Storage bucket. Only admins can read or delete stored files.
- Uploads are limited to PDF/JPEG/PNG/WebP and 10 MB per file.
- Do not publish public links to passports or candidate documents.

## Before production

- Implement the Supabase client in the front end using only the URL and anon/publishable key.
- Upload files to a unique UUID folder and save the resulting object paths with the application record.
- Use authenticated admin sessions and short-lived signed URLs for document previews.
- Add anti-spam/rate limiting, consent and privacy notice, retention/deletion process, and test all RLS policies using anon and admin accounts.
- Verify local privacy and employment-data requirements before accepting real passport data.

## Languages

Arabic and English only.
