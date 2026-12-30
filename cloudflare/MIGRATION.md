# Wathefni Cloudflare migration — draft

This branch is a migration workspace. The live `main` branch is intentionally unchanged.

## Target architecture

- Static bilingual frontend: Cloudflare Pages (or Workers Static Assets).
- Backend: Cloudflare Worker API; all privileged reads/writes go through server-side authorization.
- Relational data: D1; initial schema draft is in `cloudflare/schema.sql`.
- Candidate documents: private R2 bucket. D1 stores only opaque object keys and metadata.
- Authentication: password hashes held server-side; random opaque session tokens stored only as hashes; Secure, HttpOnly, SameSite cookies; CSRF validation; rate limiting and login throttling.
- Companies: every company API query is scoped to the authenticated company ID on the server.
- Shortlist: only assigned candidates are visible to the matching company. The company projection is limited to full name, portrait, CV, experience, job and country. Phone, email, date of birth, passport, full-body photo, notes and all other candidates remain inaccessible.
- File delivery: Worker checks session, company ownership, shortlist assignment and file kind before streaming from private R2. Never expose bucket URLs or guessable object keys.

## Migration order

1. Review this D1 schema and implement Worker endpoints and authorization tests.
2. Create D1 and private R2 resources in the user's Cloudflare account.
3. Configure Worker secrets/bindings without putting secrets in GitHub.
4. Deploy a staging API and test admin, company isolation, candidate submission, shortlist visibility, file authorization, CSRF and rate limits.
5. Switch frontend modules to the new API and remove Supabase imports/configuration only after staging passes.
6. Cut over Pages/Workers and verify the public site and admin/company workflows.
7. Migrate existing records only from an authorized export. Never place candidate data, CVs or passports in this repository.

## Important status

- This is a design/schema draft, not a deployed database.
- No D1 database or R2 bucket has been created.
- No Worker has been deployed.
- Existing production code still imports Supabase; do not treat the live site as migrated.
- Existing candidate data has not been exported or moved.
- No Cloudflare account-management connector is available in the connected tools at this time.
- The prior shortlist implementation in the old Supabase code is not production-ready for the new architecture.
