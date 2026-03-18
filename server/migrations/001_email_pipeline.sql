-- ExecutiveEdge: Email Pipeline Migration
-- Run this in the Supabase SQL Editor

-- 1. Drop obsolete tables
DROP TABLE IF EXISTS parsed_expenses;
DROP TABLE IF EXISTS email_sources;

-- 2. Create emails table (temporary storage — deleted after processing)
CREATE TABLE IF NOT EXISTS emails (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  gmail_message_id text NOT NULL,
  subject text,
  body text,
  sender text,
  received_at timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, gmail_message_id)
);

ALTER TABLE emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own emails"
  ON emails FOR ALL
  USING (auth.uid() = user_id);

-- Service role bypass for backend operations
CREATE POLICY "Service role full access on emails"
  ON emails FOR ALL
  USING (true)
  WITH CHECK (true);

-- 3. Create ai_processing_jobs table
CREATE TABLE IF NOT EXISTS ai_processing_jobs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_type text NOT NULL DEFAULT 'email_sync',
  status text NOT NULL DEFAULT 'pending',
  total_items int DEFAULT 0,
  processed_items int DEFAULT 0,
  created_transactions int DEFAULT 0,
  skipped_emails int DEFAULT 0,
  error_message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE ai_processing_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own jobs"
  ON ai_processing_jobs FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "Service role full access on ai_processing_jobs"
  ON ai_processing_jobs FOR ALL
  USING (true)
  WITH CHECK (true);

-- 4. Enforce 1 insight row per user
CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_weekly_insights_user_id
  ON ai_weekly_insights(user_id);
