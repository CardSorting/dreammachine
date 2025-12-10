-- Add social features to stories table
-- This migration adds public sharing, view tracking, and related functionality

-- Add is_public column to stories table
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT false NOT NULL;

-- Add view_count column to stories table
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS view_count INTEGER DEFAULT 0 NOT NULL;

-- Add share_token column for secure public sharing (optional, for future use)
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS share_token UUID DEFAULT uuid_generate_v4();

-- Add constraint to ensure view_count is non-negative
ALTER TABLE public.stories
  ADD CONSTRAINT stories_view_count_non_negative 
  CHECK (view_count >= 0);

-- Create index for efficient public story queries
CREATE INDEX IF NOT EXISTS idx_stories_public_created 
  ON public.stories(is_public, created_at DESC) 
  WHERE is_public = true;

-- Create index for view_count sorting
CREATE INDEX IF NOT EXISTS idx_stories_view_count 
  ON public.stories(view_count DESC) 
  WHERE is_public = true;

-- Add RLS policy to allow public read access to public stories
CREATE POLICY "Public stories are viewable by everyone"
  ON public.stories FOR SELECT
  USING (is_public = true);

-- Add RLS policy to allow public read access to pages of public stories
CREATE POLICY "Public story pages are viewable by everyone"
  ON public.story_pages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_pages.story_id
      AND stories.is_public = true
    )
  );

-- Function to safely increment view count
-- This prevents race conditions and ensures atomic updates
CREATE OR REPLACE FUNCTION public.increment_story_views(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET view_count = view_count + 1
  WHERE id = story_id_param
    AND is_public = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION public.increment_story_views(UUID) TO anon, authenticated;

-- Add comment to document the new columns
COMMENT ON COLUMN public.stories.is_public IS 'Whether the story is publicly visible and shareable';
COMMENT ON COLUMN public.stories.view_count IS 'Number of times the story has been viewed (only for public stories)';
COMMENT ON COLUMN public.stories.share_token IS 'Unique token for secure public sharing (optional)';

