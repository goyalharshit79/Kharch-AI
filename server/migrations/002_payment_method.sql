-- ExecutiveEdge: Add payment method and bank name columns
-- Run this in the Supabase SQL Editor

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payment_method text;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS bank_name text;
