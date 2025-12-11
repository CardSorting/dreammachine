-- Create gemini_usage table for tracking per-user API call usage
-- This enables rate limiting and analytics per authenticated user

CREATE TABLE IF NOT EXISTS gemini_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  call_type TEXT NOT NULL CHECK (call_type IN ('text', 'audio')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_gemini_usage_user_id ON gemini_usage(user_id);
CREATE INDEX IF NOT EXISTS idx_gemini_usage_created_at ON gemini_usage(created_at);
CREATE INDEX IF NOT EXISTS idx_gemini_usage_user_created ON gemini_usage(user_id, created_at);

-- Index for call type filtering
CREATE INDEX IF NOT EXISTS idx_gemini_usage_call_type ON gemini_usage(call_type);

-- Enable Row Level Security
ALTER TABLE gemini_usage ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only view their own usage records
CREATE POLICY "Users can view their own gemini usage"
  ON gemini_usage
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: System can insert usage records (via service role)
-- Note: This is handled via service role key, not RLS
-- Users cannot directly insert their own records to prevent manipulation

-- Add comment for documentation
COMMENT ON TABLE gemini_usage IS 'Tracks Gemini API usage per authenticated user for rate limiting and analytics';
COMMENT ON COLUMN gemini_usage.user_id IS 'Reference to authenticated user';
COMMENT ON COLUMN gemini_usage.call_type IS 'Type of API call: text or audio';
COMMENT ON COLUMN gemini_usage.metadata IS 'Additional context about the API call (optional)';
