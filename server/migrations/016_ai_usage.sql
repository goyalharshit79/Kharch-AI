-- 016: Per-user daily AI usage counters (cost caps for chat / reports / insights).
-- Apply manually in the Supabase SQL editor, like the other migrations.

CREATE TABLE IF NOT EXISTS ai_usage (
  user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day        date        NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  kind       text        NOT NULL,          -- 'chat' | 'report' | 'insights' | 'parse'
  count      integer     NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day, kind)
);

ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own ai_usage" ON ai_usage;
CREATE POLICY "Users read own ai_usage" ON ai_usage FOR SELECT USING (auth.uid() = user_id);

-- Atomic "increment and return the new count". Called by the backend (service role).
CREATE OR REPLACE FUNCTION increment_ai_usage(p_user_id uuid, p_kind text, p_amount integer DEFAULT 1)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  INSERT INTO ai_usage (user_id, day, kind, count)
  VALUES (p_user_id, (now() AT TIME ZONE 'Asia/Kolkata')::date, p_kind, p_amount)
  ON CONFLICT (user_id, day, kind)
  DO UPDATE SET count = ai_usage.count + EXCLUDED.count, updated_at = now()
  RETURNING count INTO new_count;
  RETURN new_count;
END;
$$;

REVOKE ALL ON FUNCTION increment_ai_usage(uuid, text, integer) FROM PUBLIC, anon, authenticated;

-- Category rules learned per user ("this merchant is Groceries"), used before any AI call.
CREATE TABLE IF NOT EXISTS merchant_category_rules (
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  merchant    text        NOT NULL,         -- lower-cased merchant name
  category_id integer     NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, merchant)
);

ALTER TABLE merchant_category_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own merchant rules" ON merchant_category_rules;
CREATE POLICY "Users manage own merchant rules" ON merchant_category_rules
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
