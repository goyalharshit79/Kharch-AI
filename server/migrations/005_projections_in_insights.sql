-- Add projection columns to weekly_insights table
-- Projections are generated alongside the weekly insight for all 3 dashboard timeframes

ALTER TABLE weekly_insights
  ADD COLUMN IF NOT EXISTS projections_7d jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS projections_15d jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS projections_30d jsonb DEFAULT '[]'::jsonb;

COMMENT ON COLUMN weekly_insights.projections_7d IS 'AI-generated spending projections based on 7-day history';
COMMENT ON COLUMN weekly_insights.projections_15d IS 'AI-generated spending projections based on 15-day history';
COMMENT ON COLUMN weekly_insights.projections_30d IS 'AI-generated spending projections based on 30-day history';
