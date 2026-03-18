-- ExecutiveEdge: Smart Email Sync Migration
-- Run this in the Supabase SQL Editor

-- 1. Add last_synced_at to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_synced_at timestamptz;

-- 2. Create lightweight processed_emails table (replaces heavy emails table)
CREATE TABLE IF NOT EXISTS processed_emails (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  gmail_message_id text NOT NULL,
  processed_at timestamptz DEFAULT now(),
  UNIQUE(user_id, gmail_message_id)
);

ALTER TABLE processed_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own processed_emails"
  ON processed_emails FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Service role full access on processed_emails"
  ON processed_emails FOR ALL
  USING (true)
  WITH CHECK (true);

-- 3. Drop the old emails table (no longer needed)
DROP TABLE IF EXISTS emails;
