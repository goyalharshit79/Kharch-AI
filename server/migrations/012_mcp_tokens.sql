-- Add MCP API token support to profiles
-- Users can generate a long-lived token for connecting AI agents via MCP

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS mcp_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS mcp_token_created_at TIMESTAMPTZ;
