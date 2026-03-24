-- Migration 010: Add plan_billing and plan_renews columns to profiles
-- These columns track the active paid plan's billing cycle and renewal date.
-- They are written by the Razorpay webhook handler on subscription activation.

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS plan_billing text,
  ADD COLUMN IF NOT EXISTS plan_renews timestamptz;
