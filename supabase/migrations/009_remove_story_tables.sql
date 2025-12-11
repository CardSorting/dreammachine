-- Remove storybook functionality - Remove story-specific tables
-- Videos are now stored directly in stories table (with has_video = true)
-- This migration removes story_pages and other story-specific features

-- ============================================================================
-- Drop story-specific tables
-- ============================================================================

-- Drop story_pages table (no longer needed - videos don't use pages)
DROP TABLE IF EXISTS public.story_pages CASCADE;

-- Drop story_likes table (social features will be adapted for videos)
DROP TABLE IF EXISTS public.story_likes CASCADE;

-- Drop story_comments table (social features will be adapted for videos)
DROP TABLE IF EXISTS public.story_comments CASCADE;

-- Drop story_bookmarks table (social features will be adapted for videos)
DROP TABLE IF EXISTS public.story_bookmarks CASCADE;

-- Drop story_hashtags junction table (hashtags can be adapted for videos)
DROP TABLE IF EXISTS public.story_hashtags CASCADE;

-- Note: We keep the stories table for now since videos are stored there
-- with has_video = true. The stories table structure works for videos.
-- In the future, we may want to rename it to 'videos' or create a separate videos table.

-- ============================================================================
-- Remove story-specific functions and triggers
-- ============================================================================

-- Drop any story-specific functions if they exist
DROP FUNCTION IF EXISTS public.increment_story_views(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.increment_video_views(UUID) CASCADE;

-- Recreate increment_video_views function for videos
CREATE OR REPLACE FUNCTION public.increment_video_views(video_id_param UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.stories
  SET video_views = video_views + 1
  WHERE id = video_id_param AND has_video = true;
END;
$$;

-- ============================================================================
-- Update indexes (remove story-specific, keep video-specific)
-- ============================================================================

-- Remove story_pages indexes (table is dropped)
-- These are automatically removed when table is dropped

-- Keep video-related indexes on stories table
-- idx_stories_has_video already exists from migration 008
-- idx_stories_video_views already exists from migration 008

-- ============================================================================
-- Update RLS policies
-- ============================================================================

-- Remove RLS policies for dropped tables (automatically removed)
-- Keep RLS policies for stories table (used for videos)

-- ============================================================================
-- Clean up any remaining story-specific data
-- ============================================================================

-- Optional: Delete any stories that don't have videos (if you want a clean break)
-- Uncomment the following if you want to remove all non-video stories:
-- DELETE FROM public.stories WHERE has_video = false;

-- Note: This migration removes story-specific functionality but keeps
-- the stories table structure for videos. The stories table now serves
-- as the videos table with has_video = true for all records.
