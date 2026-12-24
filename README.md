# منصة وظفني | Wathefni Platform

Arabic/English recruitment platform for Alkair Recruitment.

## Free-first setup

- GitHub Pages for static hosting.
- Supabase Free for database, administrator authentication and private candidate-document storage (subject to free-tier quotas and service terms).
- No paid domain is required.
- Never commit passwords, service-role keys, candidate records, CVs or passports.

## Deploy status

GitHub Pages deploys `index.html`, `app.js`, and `supabase-config.js`. The Supabase project is configured, administrator sign-in and dashboard access have been verified, a vacancy has been published, and a test application submission returned a tracking ID. The latest Pages deployment for the candidate search/filter update completed successfully.

## Connect the free Supabase backend

1. Create a Supabase project on the free tier.
2. In **SQL Editor**, run `supabase/schema.sql` first, then run `supabase/company-portal.sql`. The second script creates the isolated company accounts, requests and job-offer review workflow. It does not grant companies access to candidate records or private documents.
3. In **Authentication → Users**, create your administrator account.
4. Assign the administrator role to that exact email in SQL Editor:
   ```sql
   update auth.users
   set raw_app_meta_data =
     coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'YOUR_ADMIN_EMAIL';
   ```
   Replace the email. Sign out and sign in again so the refreshed JWT contains the role.
5. In **Project Settings → API**, copy the Project URL and the **anon/publishable** key.
6. Open `supabase-config.js` in GitHub and replace only:
   - `PASTE_SUPABASE_PROJECT_URL_HERE`
   - `PASTE_SUPABASE_ANON_OR_PUBLISHABLE_KEY_HERE`
   These are public browser credentials and are safe to publish only with the included RLS policies in place.
7. Commit the change. GitHub Actions will redeploy the site.
8. Open the site, test admin login, publish a vacancy, and submit a test application using non-sensitive test documents. Verify private document upload and signed-link access before accepting real candidate files.

## Implemented frontend features

- Reads active vacancies from Supabase.
- Submits candidate details and uploads CV/photos/passport to a private bucket.
- Uses a random UUID folder for each application and saves only private object paths in the application record.
- Administrator login through Supabase Auth; dashboard checks the server-controlled `app_metadata.role = admin` claim.
- Admin can publish/deactivate vacancies, review applications, update candidate status, search applications by name/position/phone, filter by country/status, and open private files through short-lived signed links.
- Statuses: submitted, reviewing, interview_accepted, rejected, selected.
- No unverified sample vacancies are seeded into the database.

## Security notes

- The browser uses only the public anon/publishable key. Never use a `service_role` or secret key in frontend code.
- Applicants cannot read the applications table. Only administrators can read/update candidate records and read/delete private documents.
- The Storage bucket is private; each file is limited to 10 MB and accepted MIME types are PDF/JPEG/PNG/WebP.
- The public application form blocks submission while backend configuration is missing and requires a PDF CV.
- Before production, test RLS with both anonymous and admin accounts; add rate limiting/anti-spam, a clear privacy notice, retention/deletion procedures and local legal review. Do not accept real passport images until these checks are complete.
- Supabase Free has usage limits and may pause inactive projects; check its current terms and quotas.

## Advertisements (new)
1. In Supabase **SQL Editor**, run `supabase/ads.sql` once. This creates the advertisements table and row-level security policies.
2. The public home page displays only advertisements whose status is `active` and whose start/end dates include the current time.
3. After signing in as the administrator, use **Advertisement management / إدارة الإعلانات** in the dashboard to add an ad, set its image URL and destination URL (both HTTPS), schedule its dates, and set its status.
4. Admins can pause, reject, reactivate, or delete advertisements. Pending/paused/rejected and expired ads are not visible to visitors.
5. This first version is manually managed by Alkair. It does not collect payments or allow companies to publish ads themselves. Company self-service submissions and payment integration are separate future features.

## Languages

Arabic and English only.
