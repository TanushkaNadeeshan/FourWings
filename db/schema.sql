-- Four Wings Vercel edition / PostgreSQL. Safe to run again.
CREATE TABLE IF NOT EXISTS local_accounts (
 id text PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL,
 role text NOT NULL CHECK (role IN ('owner','admin')), password_hash text NOT NULL,
 created_at double precision NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS local_accounts_single_owner ON local_accounts(role) WHERE role='owner';
CREATE TABLE IF NOT EXISTS local_sessions (
 token_hash text PRIMARY KEY, account_id text NOT NULL REFERENCES local_accounts(id) ON DELETE CASCADE,
 expires_at double precision NOT NULL
);
CREATE INDEX IF NOT EXISTS local_sessions_account_idx ON local_sessions(account_id);
CREATE TABLE IF NOT EXISTS local_login_attempts (
 email text PRIMARY KEY, attempts integer NOT NULL, window_start double precision NOT NULL
);
CREATE TABLE IF NOT EXISTS sites (
 id text PRIMARY KEY, name text NOT NULL, address text NOT NULL, token text UNIQUE NOT NULL,
 active integer NOT NULL DEFAULT 1 CHECK (active IN (0,1)), created_at double precision NOT NULL
);
CREATE TABLE IF NOT EXISTS locations (
 id text PRIMARY KEY, site_id text NOT NULL REFERENCES sites(id), name text NOT NULL,
 token text UNIQUE NOT NULL, active integer NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
 created_at double precision NOT NULL
);
CREATE INDEX IF NOT EXISTS locations_site_idx ON locations(site_id);
CREATE TABLE IF NOT EXISTS submissions (
 id text PRIMARY KEY, site_id text NOT NULL REFERENCES sites(id),
 location_id text NOT NULL REFERENCES locations(id), site_name text NOT NULL,
 location_name text NOT NULL, cleaner text NOT NULL, notes text NOT NULL, created_at double precision NOT NULL
);
CREATE TABLE IF NOT EXISTS photos (
 id text PRIMARY KEY, submission_id text NOT NULL REFERENCES submissions(id),
 key text NOT NULL, mime text NOT NULL, size integer NOT NULL, filename text NOT NULL
);
CREATE INDEX IF NOT EXISTS photos_submission_idx ON photos(submission_id);
CREATE TABLE IF NOT EXISTS staged_photos (
 id text PRIMARY KEY, batch_id text NOT NULL, site_id text NOT NULL REFERENCES sites(id),
 location_id text NOT NULL REFERENCES locations(id), blob_url text NOT NULL UNIQUE,
 mime text NOT NULL, size integer NOT NULL, filename text NOT NULL, expires_at double precision NOT NULL
);
CREATE INDEX IF NOT EXISTS staged_photos_batch_idx ON staged_photos(batch_id,site_id);
CREATE INDEX IF NOT EXISTS staged_photos_expiry_idx ON staged_photos(expires_at);
CREATE TABLE IF NOT EXISTS completed_batches (
 id text PRIMARY KEY, site_id text NOT NULL REFERENCES sites(id), receipt jsonb NOT NULL, created_at double precision NOT NULL
);
