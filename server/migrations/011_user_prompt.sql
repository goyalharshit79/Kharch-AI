-- Migration 011: Add user_prompt column to profiles
-- Stores freeform user preferences sent to the LLM on all AI calls.

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS user_prompt TEXT DEFAULT NULL;

COMMENT ON COLUMN profiles.user_prompt IS
  'Freeform user preferences injected into the LLM system prompt on every AI call for this user.';
