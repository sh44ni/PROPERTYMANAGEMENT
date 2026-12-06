CREATE TABLE IF NOT EXISTS pdf_export_jobs (
  id uuid PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  request_hash text NOT NULL,
  status text NOT NULL CHECK (status IN ('rendering', 'ready', 'failed')),
  attempt integer NOT NULL DEFAULT 1,
  filename text NOT NULL,
  object_key text,
  lease_until timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, request_hash)
);
