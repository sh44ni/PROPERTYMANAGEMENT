
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0)
);

CREATE TABLE IF NOT EXISTS storage_uploads (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  object_key text UNIQUE NOT NULL,
  filename text NOT NULL,
  content_type text NOT NULL,
  expected_size integer NOT NULL CHECK (expected_size BETWEEN 1 AND 26214400),
  upload_target text NOT NULL,
  fields jsonb NOT NULL,
  expires_at timestamptz NOT NULL,
  completed_response jsonb
);

CREATE TABLE IF NOT EXISTS deleted_storage_objects (
  object_key text PRIMARY KEY,
  requested_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS pdf_artifacts (
  object_key text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  kind text NOT NULL,
  filename text NOT NULL,
  payload_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
