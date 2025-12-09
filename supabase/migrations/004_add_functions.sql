-- Database functions for complex operations
-- These functions encapsulate business logic and improve performance

-- Function to get a story with all its pages in a single query
-- This reduces round trips and improves performance
CREATE OR REPLACE FUNCTION public.get_story_with_pages(p_story_id UUID, p_user_id UUID)
RETURNS TABLE (
  story_id UUID,
  title TEXT,
  style_id TEXT,
  audio_id TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  pages JSONB
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify user owns the story
  IF NOT EXISTS (
    SELECT 1 FROM public.stories 
    WHERE id = p_story_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Story not found or access denied';
  END IF;

  RETURN QUERY
  SELECT 
    s.id,
    s.title,
    s.style_id,
    s.audio_id,
    s.created_at,
    s.updated_at,
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', sp.id,
          'page_number', sp.page_number,
          'slide_title', sp.slide_title,
          'narration', sp.narration,
          'image_prompt', sp.image_prompt,
          'image_data', sp.image_data,
          'start_time', sp.start_time,
          'created_at', sp.created_at
        ) ORDER BY sp.page_number
      ) FILTER (WHERE sp.id IS NOT NULL),
      '[]'::jsonb
    ) as pages
  FROM public.stories s
  LEFT JOIN public.story_pages sp ON sp.story_id = s.id
  WHERE s.id = p_story_id AND s.user_id = p_user_id
  GROUP BY s.id, s.title, s.style_id, s.audio_id, s.created_at, s.updated_at;
END;
$$;

-- Function to get user's stories with pagination
-- This provides efficient pagination for large story lists
CREATE OR REPLACE FUNCTION public.get_user_stories(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  style_id TEXT,
  audio_id TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  page_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    s.id,
    s.title,
    s.style_id,
    s.audio_id,
    s.created_at,
    s.updated_at,
    COUNT(sp.id) as page_count
  FROM public.stories s
  LEFT JOIN public.story_pages sp ON sp.story_id = s.id
  WHERE s.user_id = p_user_id
  GROUP BY s.id, s.title, s.style_id, s.audio_id, s.created_at, s.updated_at
  ORDER BY s.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

-- Function to delete a story and all its related data
-- This ensures cascading deletes happen in the correct order
CREATE OR REPLACE FUNCTION public.delete_story(p_story_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted_count INTEGER;
BEGIN
  -- Verify user owns the story
  IF NOT EXISTS (
    SELECT 1 FROM public.stories 
    WHERE id = p_story_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Story not found or access denied';
  END IF;

  -- Delete story pages (cascade should handle this, but being explicit)
  DELETE FROM public.story_pages WHERE story_id = p_story_id;
  
  -- Delete the story
  DELETE FROM public.stories WHERE id = p_story_id AND user_id = p_user_id;
  
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  
  RETURN v_deleted_count > 0;
END;
$$;

-- Function to update story with pages in a transaction
-- This ensures atomic updates of story and its pages
CREATE OR REPLACE FUNCTION public.update_story_with_pages(
  p_story_id UUID,
  p_user_id UUID,
  p_title TEXT DEFAULT NULL,
  p_style_id TEXT DEFAULT NULL,
  p_audio_id TEXT DEFAULT NULL,
  p_pages JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_story_id UUID;
BEGIN
  -- Verify user owns the story
  IF NOT EXISTS (
    SELECT 1 FROM public.stories 
    WHERE id = p_story_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Story not found or access denied';
  END IF;

  -- Update story if fields are provided
  IF p_title IS NOT NULL OR p_style_id IS NOT NULL OR p_audio_id IS NOT NULL THEN
    UPDATE public.stories
    SET 
      title = COALESCE(p_title, title),
      style_id = COALESCE(p_style_id, style_id),
      audio_id = COALESCE(p_audio_id, audio_id),
      updated_at = TIMEZONE('utc'::text, NOW())
    WHERE id = p_story_id AND user_id = p_user_id
    RETURNING id INTO v_story_id;
  ELSE
    v_story_id := p_story_id;
  END IF;

  -- Update pages if provided
  IF p_pages IS NOT NULL AND jsonb_array_length(p_pages) > 0 THEN
    -- Delete existing pages
    DELETE FROM public.story_pages WHERE story_id = p_story_id;
    
    -- Insert new pages
    INSERT INTO public.story_pages (
      story_id,
      page_number,
      slide_title,
      narration,
      image_prompt,
      image_data,
      start_time
    )
    SELECT
      p_story_id,
      (page->>'page_number')::INTEGER,
      page->>'slide_title',
      page->>'narration',
      page->>'image_prompt',
      page->>'image_data',
      (page->>'start_time')::NUMERIC
    FROM jsonb_array_elements(p_pages) AS page;
  END IF;

  RETURN v_story_id;
END;
$$;

-- Function to get story statistics for a user
-- Provides aggregated data about user's stories
CREATE OR REPLACE FUNCTION public.get_user_story_stats(p_user_id UUID)
RETURNS TABLE (
  total_stories BIGINT,
  total_pages BIGINT,
  stories_with_audio BIGINT,
  average_pages_per_story NUMERIC,
  latest_story_date TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(DISTINCT s.id) as total_stories,
    COUNT(sp.id) as total_pages,
    COUNT(DISTINCT CASE WHEN s.audio_id IS NOT NULL THEN s.id END) as stories_with_audio,
    CASE 
      WHEN COUNT(DISTINCT s.id) > 0 
      THEN ROUND(COUNT(sp.id)::NUMERIC / COUNT(DISTINCT s.id), 2)
      ELSE 0
    END as average_pages_per_story,
    MAX(s.created_at) as latest_story_date
  FROM public.stories s
  LEFT JOIN public.story_pages sp ON sp.story_id = s.id
  WHERE s.user_id = p_user_id;
END;
$$;

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION public.get_story_with_pages(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_stories(UUID, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_story(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_story_with_pages(UUID, UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_story_stats(UUID) TO authenticated;

