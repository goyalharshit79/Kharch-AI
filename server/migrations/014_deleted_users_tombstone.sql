-- Migration 014: Track users who deleted app data to avoid re-granting trial on relogin.

CREATE TABLE IF NOT EXISTS deleted_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  reason text
);

ALTER TABLE deleted_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on deleted_users"
  ON deleted_users FOR ALL
  USING (auth.role() = 'service_role');
