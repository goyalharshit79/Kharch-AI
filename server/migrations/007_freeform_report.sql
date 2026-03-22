-- Add freeform AI report columns to weekly_insights table
ALTER TABLE weekly_insights
  ADD COLUMN IF NOT EXISTS freeform_report text,
  ADD COLUMN IF NOT EXISTS report_generated_at timestamptz;
