-- Create table for weekly AI insights
CREATE TABLE weekly_insights (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start_date date NOT NULL,
  total_expenses numeric(10, 2) NOT NULL,
  previous_week_expenses numeric(10, 2) NOT NULL,
  is_up boolean NOT NULL,
  percentage_change text NOT NULL,
  summary_text text NOT NULL,
  key_driver_name text NOT NULL,
  key_driver_desc text NOT NULL,
  recommendation_name text NOT NULL,
  recommendation_desc text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

-- Row Level Security (RLS)
ALTER TABLE weekly_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own insights"
  ON weekly_insights FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own insights"
  ON weekly_insights FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own insights"
  ON weekly_insights FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own insights"
  ON weekly_insights FOR DELETE
  USING (auth.uid() = user_id);
