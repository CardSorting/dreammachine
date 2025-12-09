-- Additional indexes for optimized query performance
-- This migration adds composite indexes for common query patterns

-- Composite index for stories: user_id + created_at (for user's story list sorted by date)
-- This optimizes queries like: SELECT * FROM stories WHERE user_id = ? ORDER BY created_at DESC
CREATE INDEX IF NOT EXISTS idx_stories_user_created_at 
  ON public.stories(user_id, created_at DESC);

-- Index for stories by style_id (for filtering by style)
-- This optimizes queries like: SELECT * FROM stories WHERE user_id = ? AND style_id = ?
CREATE INDEX IF NOT EXISTS idx_stories_user_style 
  ON public.stories(user_id, style_id) 
  WHERE style_id IS NOT NULL;

-- Index for story pages: story_id + page_number (already exists but ensure it's optimal)
-- The existing index idx_story_pages_page_number covers this, but we'll verify it's composite
DROP INDEX IF EXISTS idx_story_pages_page_number;
CREATE INDEX IF NOT EXISTS idx_story_pages_story_page 
  ON public.story_pages(story_id, page_number);

-- Index for profiles by email (for user lookups)
-- This optimizes queries like: SELECT * FROM profiles WHERE email = ?
CREATE INDEX IF NOT EXISTS idx_profiles_email 
  ON public.profiles(email);

-- Partial index for stories with audio (for filtering stories with audio)
-- This optimizes queries like: SELECT * FROM stories WHERE user_id = ? AND audio_id IS NOT NULL
CREATE INDEX IF NOT EXISTS idx_stories_user_audio 
  ON public.stories(user_id, audio_id) 
  WHERE audio_id IS NOT NULL;

-- Index for story pages with start_time (for audio sync queries)
-- This optimizes queries that filter or order by start_time
CREATE INDEX IF NOT EXISTS idx_story_pages_start_time 
  ON public.story_pages(story_id, start_time) 
  WHERE start_time IS NOT NULL;

-- GIN index for full-text search on story titles (if needed for search functionality)
-- This enables efficient text search: SELECT * FROM stories WHERE title ILIKE '%search%'
-- Note: For production, consider using PostgreSQL's full-text search instead
CREATE INDEX IF NOT EXISTS idx_stories_title_trgm 
  ON public.stories USING gin(title gin_trgm_ops);

-- Enable pg_trgm extension for trigram matching in extensions schema (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Index for profiles updated_at (for tracking recent profile updates)
CREATE INDEX IF NOT EXISTS idx_profiles_updated_at 
  ON public.profiles(updated_at DESC);

-- Composite index for RLS policy optimization on story_pages
-- This helps optimize the EXISTS subquery in RLS policies
CREATE INDEX IF NOT EXISTS idx_stories_id_user_id 
  ON public.stories(id, user_id);

