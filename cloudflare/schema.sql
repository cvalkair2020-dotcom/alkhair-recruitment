-- Wathefni Cloudflare D1 schema (migration draft).
-- This file defines the database only. It does NOT create a D1 database,
-- deploy a Worker, create an R2 bucket, or migrate existing candidate data.
-- Apply only after reviewing the Worker API and authorization implementation.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','company')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_seen_at TEXT
);
CREATE INDEX IF NOT EXISTS sessions_account_idx ON sessions(account_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  country TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','suspended')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  country_ar TEXT NOT NULL,
  country_en TEXT NOT NULL,
  salary_ar TEXT,
  salary_en TEXT,
  details_ar TEXT,
  details_en TEXT,
  vacancies INTEGER NOT NULL DEFAULT 1 CHECK (vacancies BETWEEN 1 AND 500),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS jobs_active_created_idx ON jobs(is_active, created_at DESC);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  nationality TEXT NOT NULL,
  date_of_birth TEXT,
  phone TEXT,
  email TEXT,
  position TEXT NOT NULL,
  experience_years INTEGER CHECK (experience_years IS NULL OR experience_years BETWEEN 0 AND 60),
  preferred_country TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','reviewing','interview_accepted','rejected','selected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS applications_created_idx ON applications(created_at DESC);
CREATE INDEX IF NOT EXISTS applications_status_idx ON applications(status);

-- Store opaque R2 object keys only; never put document bytes in D1 or Git.
-- file_kind values are enforced by Worker authorization, not by frontend controls.
CREATE TABLE IF NOT EXISTS application_files (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  file_kind TEXT NOT NULL CHECK (file_kind IN ('cv','portrait','full_body','passport','other')),
  r2_object_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size BETWEEN 1 AND 10485760),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(application_id, file_kind)
);
CREATE INDEX IF NOT EXISTS application_files_application_idx ON application_files(application_id);

CREATE TABLE IF NOT EXISTS client_requests (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  job_title TEXT NOT NULL,
  destination_country TEXT NOT NULL,
  workers_count INTEGER NOT NULL CHECK (workers_count BETWEEN 1 AND 500),
  salary_offer TEXT,
  requirements TEXT,
  status TEXT NOT NULL DEFAULT 'received'
    CHECK (status IN ('received','under_review','awaiting_details','quoted','in_progress','completed','closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS client_requests_company_idx ON client_requests(company_id, created_at DESC);

CREATE TABLE IF NOT EXISTS company_job_offers (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  country_ar TEXT NOT NULL,
  country_en TEXT NOT NULL,
  salary_ar TEXT,
  salary_en TEXT,
  vacancies INTEGER NOT NULL DEFAULT 1 CHECK (vacancies BETWEEN 1 AND 500),
  details_ar TEXT,
  details_en TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','preparing','published','rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS company_job_offers_company_idx ON company_job_offers(company_id, created_at DESC);

CREATE TABLE IF NOT EXISTS shortlist_assignments (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES client_requests(id) ON DELETE CASCADE,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  company_decision TEXT NOT NULL DEFAULT 'pending'
    CHECK (company_decision IN ('pending','interview','accepted','rejected')),
  company_note TEXT,
  assigned_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(request_id, application_id)
);
CREATE INDEX IF NOT EXISTS shortlist_company_idx ON shortlist_assignments(company_id, request_id);

CREATE TABLE IF NOT EXISTS advertisements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  image_url TEXT NOT NULL,
  destination_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','paused','rejected')),
  starts_at TEXT,
  ends_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS daily_visits (
  visit_date TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (visit_date, visitor_hash)
);
CREATE INDEX IF NOT EXISTS daily_visits_date_idx ON daily_visits(visit_date);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON audit_log(created_at DESC);
