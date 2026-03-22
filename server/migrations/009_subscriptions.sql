-- Migration 009: Subscriptions & Payment Events
-- KharchAI monetization — Plus/Pro plans with Razorpay recurring subscriptions

-- ============================================================
-- 1. Add trial tracking columns to profiles
-- ============================================================
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz;

-- ============================================================
-- 2. Subscriptions table — one active subscription per user
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan text NOT NULL CHECK (plan IN ('plus', 'pro')),
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  status text NOT NULL CHECK (status IN ('created', 'active', 'cancelled', 'past_due', 'expired')),
  razorpay_subscription_id text UNIQUE,
  razorpay_customer_id text,
  current_period_start timestamptz NOT NULL,
  current_period_end timestamptz NOT NULL,
  cancelled_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_razorpay_id ON subscriptions(razorpay_subscription_id);

-- Only one active/cancelled/past_due subscription per user at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_active_user
  ON subscriptions(user_id)
  WHERE status IN ('created', 'active', 'cancelled', 'past_due');

-- ============================================================
-- 3. Payment events — immutable audit trail
-- ============================================================
CREATE TABLE IF NOT EXISTS payment_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES subscriptions(id),
  razorpay_payment_id text,
  razorpay_event_type text NOT NULL,
  amount_paise integer,
  payload jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_events_sub ON payment_events(subscription_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_razorpay_pid ON payment_events(razorpay_payment_id);

-- ============================================================
-- 4. RLS policies
-- ============================================================
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_events ENABLE ROW LEVEL SECURITY;

-- Users can read their own subscriptions
CREATE POLICY "Users can view own subscriptions"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Service role has full access (backend writes)
CREATE POLICY "Service role full access on subscriptions"
  ON subscriptions FOR ALL
  USING (auth.role() = 'service_role');

-- Users can read their own payment events
CREATE POLICY "Users can view own payment events"
  ON payment_events FOR SELECT
  USING (auth.uid() = user_id);

-- Service role has full access
CREATE POLICY "Service role full access on payment_events"
  ON payment_events FOR ALL
  USING (auth.role() = 'service_role');

-- ============================================================
-- 5. Update handle_new_user() trigger to set trial fields
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (
    id, full_name, email, avatar_url,
    tier, trial_started_at, trial_ends_at
  )
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url',
    'trial',
    now(),
    now() + interval '7 days'
  )
  ON CONFLICT (id) DO UPDATE SET
    trial_started_at = COALESCE(profiles.trial_started_at, now()),
    trial_ends_at = COALESCE(profiles.trial_ends_at, now() + interval '7 days'),
    tier = COALESCE(profiles.tier, 'trial');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Ensure trigger exists on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 6. Backfill existing users who don't have trial set
-- ============================================================
UPDATE profiles
SET
  tier = 'trial',
  trial_started_at = now(),
  trial_ends_at = now() + interval '7 days'
WHERE trial_started_at IS NULL;
