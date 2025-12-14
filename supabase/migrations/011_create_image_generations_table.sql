-- Create image_generations table to track image generation prompts and results
-- This table stores all image generation history for analytics, audit trail, and debugging

-- ============================================================================
-- Create image_generations table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.image_generations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  page_index INTEGER NOT NULL,
  image_prompt TEXT NOT NULL,              -- Original prompt from story page
  style_modifier TEXT,                     -- Style modifier applied (if any)
  final_prompt TEXT NOT NULL,              -- Final prompt sent to API (style + prompt)
  image_url TEXT NOT NULL,                 -- Generated image URL
  format TEXT NOT NULL CHECK (format IN ('square', 'portrait')),
  model TEXT DEFAULT 'prunaai/z-image-turbo', -- AI model used
  generation_time_ms INTEGER,             -- Time taken to generate (optional)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================================================
-- Create indexes for performance
-- ============================================================================

-- Index for querying by story and page
CREATE INDEX IF NOT EXISTS idx_image_generations_story_page 
  ON public.image_generations(story_id, page_index);

-- Index for querying by user (for analytics)
CREATE INDEX IF NOT EXISTS idx_image_generations_user_id 
  ON public.image_generations(user_id, created_at DESC);

-- Index for querying by creation time (for recent generations)
CREATE INDEX IF NOT EXISTS idx_image_generations_created_at 
  ON public.image_generations(created_at DESC);

-- Index for querying by format (for analytics)
CREATE INDEX IF NOT EXISTS idx_image_generations_format 
  ON public.image_generations(format, created_at DESC);

-- ============================================================================
-- Add constraints
-- ============================================================================

-- Ensure image_prompt is not empty
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'image_generations_image_prompt_not_empty'
  ) THEN
    ALTER TABLE public.image_generations
      ADD CONSTRAINT image_generations_image_prompt_not_empty
      CHECK (length(trim(image_prompt)) > 0);
  END IF;
END $$;

-- Ensure final_prompt is not empty
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'image_generations_final_prompt_not_empty'
  ) THEN
    ALTER TABLE public.image_generations
      ADD CONSTRAINT image_generations_final_prompt_not_empty
      CHECK (length(trim(final_prompt)) > 0);
  END IF;
END $$;

-- Ensure image_url is not empty
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'image_generations_image_url_not_empty'
  ) THEN
    ALTER TABLE public.image_generations
      ADD CONSTRAINT image_generations_image_url_not_empty
      CHECK (length(trim(image_url)) > 0);
  END IF;
END $$;

-- Limit prompt lengths (prevent extremely long prompts)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'image_generations_image_prompt_length'
  ) THEN
    ALTER TABLE public.image_generations
      ADD CONSTRAINT image_generations_image_prompt_length
      CHECK (length(image_prompt) <= 2000);
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'image_generations_final_prompt_length'
  ) THEN
    ALTER TABLE public.image_generations
      ADD CONSTRAINT image_generations_final_prompt_length
      CHECK (length(final_prompt) <= 3000);
  END IF;
END $$;

-- Ensure page_index is non-negative
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'image_generations_page_index_non_negative'
  ) THEN
    ALTER TABLE public.image_generations
      ADD CONSTRAINT image_generations_page_index_non_negative
      CHECK (page_index >= 0);
  END IF;
END $$;

-- Ensure generation_time_ms is non-negative (if provided)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'image_generations_generation_time_non_negative'
  ) THEN
    ALTER TABLE public.image_generations
      ADD CONSTRAINT image_generations_generation_time_non_negative
      CHECK (generation_time_ms IS NULL OR generation_time_ms >= 0);
  END IF;
END $$;

-- ============================================================================
-- Enable Row Level Security
-- ============================================================================

ALTER TABLE public.image_generations ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies
-- ============================================================================

-- Users can view their own image generations
CREATE POLICY "Users can view own image generations"
  ON public.image_generations FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create image generations for their own stories
CREATE POLICY "Users can create own image generations"
  ON public.image_generations FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = image_generations.story_id
      AND stories.user_id = auth.uid()
    )
  );

-- Users can update their own image generations (for corrections)
CREATE POLICY "Users can update own image generations"
  ON public.image_generations FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own image generations
CREATE POLICY "Users can delete own image generations"
  ON public.image_generations FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE public.image_generations IS 'Tracks all image generation prompts and results for analytics and audit trail';
COMMENT ON COLUMN public.image_generations.story_id IS 'Reference to the story this image belongs to';
COMMENT ON COLUMN public.image_generations.user_id IS 'User who generated the image';
COMMENT ON COLUMN public.image_generations.page_index IS 'Page index in the story (0-based)';
COMMENT ON COLUMN public.image_generations.image_prompt IS 'Original prompt from the story page';
COMMENT ON COLUMN public.image_generations.style_modifier IS 'Style modifier applied to the prompt (if any)';
COMMENT ON COLUMN public.image_generations.final_prompt IS 'Final prompt sent to the AI model (style + original prompt)';
COMMENT ON COLUMN public.image_generations.image_url IS 'URL of the generated image';
COMMENT ON COLUMN public.image_generations.format IS 'Image format: square or portrait';
COMMENT ON COLUMN public.image_generations.model IS 'AI model used for generation';
COMMENT ON COLUMN public.image_generations.generation_time_ms IS 'Time taken to generate the image in milliseconds';
