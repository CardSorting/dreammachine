-- Add video features and hashtags system
-- This migration adds video storage fields, hashtags, and related functionality

-- ============================================================================
-- Add video fields to stories table
-- ============================================================================

ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS video_thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS video_description TEXT,
  ADD COLUMN IF NOT EXISTS has_video BOOLEAN DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS video_duration NUMERIC,
  ADD COLUMN IF NOT EXISTS video_views INTEGER DEFAULT 0 NOT NULL;

-- Add constraints to ensure counts are non-negative
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'stories_video_views_non_negative'
  ) THEN
    ALTER TABLE public.stories
      ADD CONSTRAINT stories_video_views_non_negative 
      CHECK (video_views >= 0);
  END IF;
END $$;

-- Create indexes for video queries
CREATE INDEX IF NOT EXISTS idx_stories_has_video 
  ON public.stories(has_video, created_at DESC) 
  WHERE has_video = true AND is_public = true;

CREATE INDEX IF NOT EXISTS idx_stories_video_views 
  ON public.stories(video_views DESC) 
  WHERE has_video = true AND is_public = true;

-- ============================================================================
-- Create hashtags system
-- ============================================================================

-- Hashtags table
CREATE TABLE IF NOT EXISTS public.hashtags (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  usage_count INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Story-hashtag junction table
CREATE TABLE IF NOT EXISTS public.story_hashtags (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  hashtag_id UUID REFERENCES public.hashtags(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(story_id, hashtag_id)
);

-- Add constraints
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'hashtags_usage_count_non_negative'
  ) THEN
    ALTER TABLE public.hashtags
      ADD CONSTRAINT hashtags_usage_count_non_negative 
      CHECK (usage_count >= 0);
  END IF;
END $$;

-- Create indexes for hashtags
CREATE INDEX IF NOT EXISTS idx_hashtags_name 
  ON public.hashtags(name);

CREATE INDEX IF NOT EXISTS idx_hashtags_usage_count 
  ON public.hashtags(usage_count DESC);

CREATE INDEX IF NOT EXISTS idx_story_hashtags_story_id 
  ON public.story_hashtags(story_id);

CREATE INDEX IF NOT EXISTS idx_story_hashtags_hashtag_id 
  ON public.story_hashtags(hashtag_id);

CREATE INDEX IF NOT EXISTS idx_story_hashtags_created_at 
  ON public.story_hashtags(created_at DESC);

-- ============================================================================
-- Enable Row Level Security
-- ============================================================================

ALTER TABLE public.hashtags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_hashtags ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies for hashtags
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Hashtags are viewable by everyone" ON public.hashtags;
DROP POLICY IF EXISTS "Authenticated users can create hashtags" ON public.hashtags;

-- Anyone can view hashtags
CREATE POLICY "Hashtags are viewable by everyone"
  ON public.hashtags FOR SELECT
  USING (true);

-- Authenticated users can create hashtags (via functions)
CREATE POLICY "Authenticated users can create hashtags"
  ON public.hashtags FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- RLS Policies for story_hashtags
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Public story hashtags are viewable by everyone" ON public.story_hashtags;
DROP POLICY IF EXISTS "Users can view own story hashtags" ON public.story_hashtags;
DROP POLICY IF EXISTS "Users can add hashtags to stories" ON public.story_hashtags;
DROP POLICY IF EXISTS "Users can remove hashtags from own stories" ON public.story_hashtags;

-- Anyone can view story-hashtag relationships for public stories
CREATE POLICY "Public story hashtags are viewable by everyone"
  ON public.story_hashtags FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_hashtags.story_id
      AND stories.is_public = true
    )
  );

-- Authenticated users can view their own story-hashtag relationships
CREATE POLICY "Users can view own story hashtags"
  ON public.story_hashtags FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_hashtags.story_id
      AND stories.user_id = auth.uid()
    )
  );

-- Users can create hashtag relationships for their own stories or public stories
CREATE POLICY "Users can add hashtags to stories"
  ON public.story_hashtags FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_hashtags.story_id
      AND (
        stories.user_id = auth.uid()
        OR stories.is_public = true
      )
    )
  );

-- Users can delete hashtag relationships from their own stories
CREATE POLICY "Users can remove hashtags from own stories"
  ON public.story_hashtags FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_hashtags.story_id
      AND stories.user_id = auth.uid()
    )
  );

-- ============================================================================
-- Database Functions
-- ============================================================================

-- Function to increment video views
CREATE OR REPLACE FUNCTION public.increment_video_views(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET video_views = video_views + 1
  WHERE id = story_id_param
    AND has_video = true
    AND is_public = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get or create hashtag
CREATE OR REPLACE FUNCTION public.get_or_create_hashtag(hashtag_name TEXT)
RETURNS UUID AS $$
DECLARE
  hashtag_id UUID;
  normalized_name TEXT;
BEGIN
  -- Normalize hashtag name (lowercase, remove # if present)
  normalized_name := LOWER(TRIM(hashtag_name));
  normalized_name := REGEXP_REPLACE(normalized_name, '^#+', '');
  
  -- Try to get existing hashtag
  SELECT id INTO hashtag_id
  FROM public.hashtags
  WHERE name = normalized_name;
  
  -- Create if doesn't exist
  IF hashtag_id IS NULL THEN
    INSERT INTO public.hashtags (name, usage_count)
    VALUES (normalized_name, 0)
    RETURNING id INTO hashtag_id;
  END IF;
  
  RETURN hashtag_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to add hashtag to story
CREATE OR REPLACE FUNCTION public.add_hashtag_to_story(story_id_param UUID, hashtag_name TEXT)
RETURNS void AS $$
DECLARE
  hashtag_id UUID;
BEGIN
  -- Get or create hashtag
  hashtag_id := public.get_or_create_hashtag(hashtag_name);
  
  -- Add relationship if not exists
  INSERT INTO public.story_hashtags (story_id, hashtag_id)
  VALUES (story_id_param, hashtag_id)
  ON CONFLICT (story_id, hashtag_id) DO NOTHING;
  
  -- Increment usage count
  UPDATE public.hashtags
  SET usage_count = usage_count + 1,
      updated_at = TIMEZONE('utc'::text, NOW())
  WHERE id = hashtag_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to remove hashtag from story
CREATE OR REPLACE FUNCTION public.remove_hashtag_from_story(story_id_param UUID, hashtag_name TEXT)
RETURNS void AS $$
DECLARE
  hashtag_id UUID;
  normalized_name TEXT;
BEGIN
  -- Normalize hashtag name
  normalized_name := LOWER(TRIM(hashtag_name));
  normalized_name := REGEXP_REPLACE(normalized_name, '^#+', '');
  
  -- Get hashtag ID
  SELECT id INTO hashtag_id
  FROM public.hashtags
  WHERE name = normalized_name;
  
  IF hashtag_id IS NOT NULL THEN
    -- Remove relationship
    DELETE FROM public.story_hashtags
    WHERE story_id = story_id_param
      AND hashtag_id = hashtag_id;
    
    -- Decrement usage count
    UPDATE public.hashtags
    SET usage_count = GREATEST(usage_count - 1, 0),
        updated_at = TIMEZONE('utc'::text, NOW())
    WHERE id = hashtag_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update hashtag updated_at
CREATE OR REPLACE FUNCTION public.update_hashtag_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS update_hashtags_updated_at ON public.hashtags;

-- Trigger for hashtag updated_at
CREATE TRIGGER update_hashtags_updated_at
  BEFORE UPDATE ON public.hashtags
  FOR EACH ROW EXECUTE FUNCTION public.update_hashtag_updated_at();

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.increment_video_views(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_hashtag(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_hashtag_to_story(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_hashtag_from_story(UUID, TEXT) TO authenticated;

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON COLUMN public.stories.video_url IS 'URL to uploaded video in storage';
COMMENT ON COLUMN public.stories.video_thumbnail_url IS 'URL to video thumbnail image';
COMMENT ON COLUMN public.stories.video_description IS 'Caption/description for the video';
COMMENT ON COLUMN public.stories.has_video IS 'Flag indicating if story has an exported video';
COMMENT ON COLUMN public.stories.video_duration IS 'Video duration in seconds';
COMMENT ON COLUMN public.stories.video_views IS 'Number of video views';
COMMENT ON TABLE public.hashtags IS 'Hashtags used in stories';
COMMENT ON TABLE public.story_hashtags IS 'Junction table linking stories to hashtags';
