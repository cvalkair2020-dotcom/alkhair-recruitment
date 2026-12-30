# Wathefni — migration away from Supabase

## Decision

The current frontend is not independent of Supabase. Do not collect real candidate records or identity documents until a replacement backend is deployed and security-tested.

## Target architecture (free-first)

- **Frontend:** keep the existing GitHub Pages site and Arabic/English interface.
- **API:** Cloudflare Worker endpoints; all writes and privileged reads go through the Worker.
- **Database:** Cloudflare D1 for vacancies, candidate metadata, companies, recruitment requests, shortlist assignments and audit events.
- **Private files:** Cloudflare R2 private bucket for CVs and approved candidate files. Never expose bucket objects through public URLs.
- **Authentication:** administrator and company sessions validated by the Worker; passwords stored only as strong salted hashes using a maintained password-hashing library. Do not put admin secrets in browser JavaScript or GitHub.
- **Abuse controls:** rate limiting and Turnstile on public submissions, plus server-side validation and file-size/type checks.

Free-plan quotas and availability must be checked in the Cloudflare dashboard before deployment. No paid service should be enabled without the owner's explicit approval.

## Privacy and authorization rules

1. Candidate records, phone numbers, email addresses, passport images and all uploaded documents are private to Alkair administrators.
2. A company sees only the candidate profiles explicitly assigned to its own recruitment request by the administrator.
3. The company profile contains only approved fields: name, portrait, CV and relevant work experience. It never receives phone, email, passport, date of birth, internal notes, or unselected candidates.
4. Company users can see only their own requests, their own shortlist and general request status.
5. Every API endpoint must enforce authorization server-side. Hiding a button or filtering data in browser JavaScript is not access control.
6. Private files are delivered only after a fresh authorization check using short-lived, one-time or narrowly scoped download links.
7. Admin actions (publish job, shortlist, revoke access, change status, delete record) are recorded in an audit log.
8. Provide a documented retention and deletion process. Do not request passport images at initial application unless strictly necessary for a real recruitment process.

## Data model

- `admins`: id, email, password_hash, active, created_at
- `companies`: id, company_name, country, contact_name, contact_email, password_hash, active, created_at
- `jobs`: id, title_ar, title_en, country_ar, country_en, salary_ar, salary_en, details_ar, details_en, vacancies, is_active, created_at
- `applications`: id, full_name, nationality, email, position, experience_years, preferred_country, notes, status, created_at
- `private_files`: id, application_id, kind, object_key, mime_type, size_bytes, created_at
- `client_requests`: id, company_id, job_title, destination_country, workers_count, salary_offer, requirements, status, created_at
- `request_shortlist_candidates`: id, request_id, company_id, application_id, company_decision, assigned_by, assigned_at
- `audit_log`: id, actor_type, actor_id, action, target_type, target_id, created_at

## API outline

- `POST /api/applications` — validate and create candidate application; upload files through a separate authenticated/limited upload flow.
- `GET /api/jobs` — list active vacancies only.
- `POST /api/auth/admin/login`, `POST /api/auth/company/login`, `POST /api/auth/logout`.
- `GET/POST /api/company/requests` — company-scoped requests only.
- `GET /api/company/shortlist` — return only records explicitly assigned to the authenticated company, with the approved field allowlist.
- `POST /api/admin/jobs`, `PATCH /api/admin/applications/:id`, `POST /api/admin/shortlist`, `DELETE /api/admin/shortlist/:id` — admin-only actions.
- `GET /api/admin/applications` and `GET /api/admin/files/:id` — admin-only candidate access.

## Migration sequence

1. Freeze real-data collection in the current frontend and remove the false impression that a demo submission is stored.
2. Create the Worker, D1 database and private R2 bucket in a Cloudflare account.
3. Apply schema and server-side authorization tests before connecting the public form.
4. Implement and test admin authentication, then company isolation, then candidate upload and shortlist.
5. Migrate only verified, necessary records through a secure export/import; never put candidate data in GitHub.
6. Switch the frontend API base to the Worker, remove Supabase dependencies and credentials, and run anonymous/company/admin security tests.
7. Enable real applications only after all tests pass.

## Current status

This document records the approved replacement design. It does not claim that the Cloudflare backend is deployed. Deployment requires access to the Cloudflare account and creation of the Worker, D1 and R2 resources. Until then, use test data only and do not upload real CVs, portraits or passports.
