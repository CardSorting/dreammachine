-- Optimize image_generations table for feed performance
-- This migration adds indexes, engagement columns, and optimized queries

-- ============================================================================
-- Add engagement columns for trending/feed algorithms
-- ============================================================================

-- Add view_count for image views
ALTER TABLE public.image_generations 
  ADD COLUMN IF NOT EXISTS view_count INTEGER DEFAULT 0 NOT NULL;

-- Add like_count for image likes
ALTER TABLE public.image_generations 
  ADD COLUMN IF NOT EXISTS like_count INTEGER DEFAULT 0 NOT NULL;

-- Add is_featured flag for editorial picks
ALTER TABLE public.image_generations 
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false NOT NULL;

-- ============================================================================
-- Add optimized composite indexes for feed queries
-- ============================================================================

-- Index for trending images (by view_count and created_at)
CREATE INDEX IF NOT EXISTS idx_image_generations_trending 
  ON public.image_generations(view_count DESC, created_at DESC);

-- Index for following feed (user_id + created_at for efficient range queries)
CREATE INDEX IF NOT EXISTS idx_image_generations_user_feed 
  ON public.image_generations(user_id, created_at DESC)
  INCLUDE (image_url, image_prompt, format, story_id);

-- Index for featured images
CREATE INDEX IF NOT EXISTS idx_image_generations_featured 
  ON public.image_generations(is_featured, created_at DESC)
  WHERE is_featured = true;

-- ============================================================================
-- Create materialized view for trending images (refreshed periodically)
-- ============================================================================

-- Drop existing materialized view if exists
DROP MATERIALIZED VIEW IF EXISTS public.trending_images_mv;

-- Create materialized view for trending images
-- This pre-computes the trending score and joins with profiles
CREATE MATERIALIZED VIEW public.trending_images_mv AS
SELECT 
  ig.id,
  ig.story_id,
  ig.user_id,
  ig.page_index,
  ig.image_prompt,
  ig.style_modifier,
  ig.image_url,
  ig.format,
  ig.created_at,
  ig.view_count,
  ig.like_count,
  s.title as story_title,
  p.full_name as creator_name,
  p.username as creator_username,
  p.avatar_url as creator_avatar,
  -- Trending score: views + (likes * 5) + recency bonus
  (
    COALESCE(ig.view_count, 0) + 
    (COALESCE(ig.like_count, 0) * 5) + 
    GREATEST(0, 100 - EXTRACT(EPOCH FROM (NOW() - ig.created_at)) / 3600)::INTEGER
  ) as trending_score
FROM public.image_generations ig
LEFT JOIN public.stories s ON ig.story_id = s.id
LEFT JOIN public.profiles p ON ig.user_id = p.id
WHERE ig.created_at > NOW() - INTERVAL '7 days'  -- Only recent images
ORDER BY trending_score DESC
LIMIT 1000;

-- Create unique index on materialized view for concurrent refresh
CREATE UNIQUE INDEX IF NOT EXISTS idx_trending_images_mv_id 
  ON public.trending_images_mv(id);

-- Index for efficient ordering
CREATE INDEX IF NOT EXISTS idx_trending_images_mv_score 
  ON public.trending_images_mv(trending_score DESC);

-- ============================================================================
-- Create function to refresh materialized view
-- ============================================================================

CREATE OR REPLACE FUNCTION public.refresh_trending_images()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.trending_images_mv;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.refresh_trending_images() TO authenticated;

-- ============================================================================
-- Create function to get trending images efficiently
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_trending_images(
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  story_id UUID,
  user_id UUID,
  page_index INTEGER,
  image_prompt TEXT,
  style_modifier TEXT,
  image_url TEXT,
  format TEXT,
  created_at TIMESTAMPTZ,
  view_count INTEGER,
  like_count INTEGER,
  story_title TEXT,
  creator_name TEXT,
  creator_username TEXT,
  creator_avatar TEXT,
  trending_score BIGINT
)
LANGUAGE sql
STABLE
AS $$
  SELECT 
    id,
    story_id,
    user_id,
    page_index,
    image_prompt,
    style_modifier,
    image_url,
    format,
    created_at,
    view_count,
    like_count,
    story_title,
    creator_name,
    creator_username,
    creator_avatar,
    trending_score
  FROM public.trending_images_mv
  ORDER BY trending_score DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.get_trending_images(INTEGER, INTEGER) TO anon, authenticated;

-- ============================================================================
-- Create function to get following images efficiently
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_following_images(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  story_id UUID,
  user_id UUID,
  page_index INTEGER,
  image_prompt TEXT,
  style_modifier TEXT,
  image_url TEXT,
  format TEXT,
  created_at TIMESTAMPTZ,
  view_count INTEGER,
  like_count INTEGER,
  story_title TEXT,
  creator_name TEXT,
  creator_username TEXT,
  creator_avatar TEXT
)
LANGUAGE sql
STABLE
AS $$
  SELECT 
    ig.id,
    ig.story_id,
    ig.user_id,
    ig.page_index,
    ig.image_prompt,
    ig.style_modifier,
    ig.image_url,
    ig.format,
    ig.created_at,
    ig.view_count,
    ig.like_count,
    s.title as story_title,
    p.full_name as creator_name,
    p.username as creator_username,
    p.avatar_url as creator_avatar
  FROM public.image_generations ig
  INNER JOIN public.user_follows uf ON ig.user_id = uf.following_id
  LEFT JOIN public.stories s ON ig.story_id = s.id
  LEFT JOIN public.profiles p ON ig.user_id = p.id
  WHERE uf.follower_id = p_user_id
  ORDER BY ig.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.get_following_images(UUID, INTEGER, INTEGER) TO authenticated;

-- ============================================================================
-- Create function to increment image view count
-- ============================================================================

CREATE OR REPLACE FUNCTION public.increment_image_views(p_image_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.image_generations
  SET view_count = view_count + 1
  WHERE id = p_image_id;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.increment_image_views(UUID) TO anon, authenticated;

-- ============================================================================
-- Create function to get mixed feed (stories + images) efficiently
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_mixed_feed(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  item_id UUID,
  item_type TEXT,
  user_id UUID,
  title TEXT,
  image_url TEXT,
  video_url TEXT,
  created_at TIMESTAMPTZ,
  view_count INTEGER,
  like_count INTEGER,
  creator_name TEXT,
  creator_username TEXT,
  creator_avatar TEXT,
  trending_score BIGINT
)
LANGUAGE sql
STABLE
AS $$
  -- Combine stories and images with UNION ALL
  WITH mixed_feed AS (
    -- Stories
    SELECT 
      s.id as item_id,
      'story'::TEXT as item_type,
      s.user_id,
      s.title,
      s.video_thumbnail_url as image_url,
      s.video_url,
      s.created_at,
      COALESCE(s.view_count, 0) as view_count,
      COALESCE(s.like_count, 0) as like_count,
      p.full_name as creator_name,
      p.username as creator_username,
      p.avatar_url as creator_avatar,
      (COALESCE(s.view_count, 0) + COALESCE(s.like_count, 0) * 5)::BIGINT as trending_score
    FROM public.stories s
    LEFT JOIN public.profiles p ON s.user_id = p.id
    WHERE s.is_public = true
      AND s.has_video = true
    
    UNION ALL
    
    -- Images
    SELECT 
      ig.id as item_id,
      'image'::TEXT as item_type,
      ig.user_id,
      COALESCE(st.title, ig.image_prompt) as title,
      ig.image_url,
      NULL as video_url,
      ig.created_at,
      COALESCE(ig.view_count, 0) as view_count,
      COALESCE(ig.like_count, 0) as like_count,
      p.full_name as creator_name,
      p.username as creator_username,
      p.avatar_url as creator_avatar,
      (COALESCE(ig.view_count, 0) + COALESCE(ig.like_count, 0) * 5)::BIGINT as trending_score
    FROM public.image_generations ig
    LEFT JOIN public.stories st ON ig.story_id = st.id
    LEFT JOIN public.profiles p ON ig.user_id = p.id
  )
  SELECT *
  FROM mixed_feed
  ORDER BY created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.get_mixed_feed(UUID, INTEGER, INTEGER) TO anon, authenticated;

-- ============================================================================
-- Add constraints for new columns
-- ============================================================================

ALTER TABLE public.image_generations
  ADD CONSTRAINT image_generations_view_count_non_negative 
  CHECK (view_count >= 0);

ALTER TABLE public.image_generations
  ADD CONSTRAINT image_generations_like_count_non_negative 
  CHECK (like_count >= 0);

-- ============================================================================
-- Schedule periodic refresh of materialized view (via pg_cron if available)
-- Note: This requires pg_cron extension. If not available, refresh manually.
-- ============================================================================

-- Uncomment if pg_cron is available:
-- SELECT cron.schedule('refresh_trending_images', '*/5 * * * *', 'SELECT public.refresh_trending_images()');

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON COLUMN public.image_generations.view_count IS 'Number of times this image has been viewed';
COMMENT ON COLUMN public.image_generations.like_count IS 'Number of likes on this image';
COMMENT ON COLUMN public.image_generations.is_featured IS 'Whether this image is featured by editors';
COMMENT ON MATERIALIZED VIEW public.trending_images_mv IS 'Pre-computed trending images for fast feed queries';
COMMENT ON FUNCTION public.get_trending_images IS 'Get trending images with pre-computed scores';
COMMENT ON FUNCTION public.get_following_images IS 'Get images from users that the given user follows';
COMMENT ON FUNCTION public.get_mixed_feed IS 'Get mixed feed of stories and images';
COMMENT ON FUNCTION public.increment_image_views IS 'Atomically increment view count for an image';
COMMENT ON FUNCTION public.refresh_trending_images IS 'Refresh the trending images materialized view';
