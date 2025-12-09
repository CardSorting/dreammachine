-- Additional constraints and validations
-- This migration adds data integrity constraints and validations

-- Add check constraints for data validation

-- Ensure story title is not empty
ALTER TABLE public.stories
  ADD CONSTRAINT stories_title_not_empty 
  CHECK (length(trim(title)) > 0);

-- Ensure page_number is positive
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_page_number_positive 
  CHECK (page_number > 0);

-- Ensure start_time is non-negative if provided
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_start_time_non_negative 
  CHECK (start_time IS NULL OR start_time >= 0);

-- Ensure narration is not empty
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_narration_not_empty 
  CHECK (length(trim(narration)) > 0);

-- Ensure image_prompt is not empty
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_image_prompt_not_empty 
  CHECK (length(trim(image_prompt)) > 0);

-- Ensure email is valid format (basic validation)
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_email_format 
  CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

-- Ensure email is not empty
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_email_not_empty 
  CHECK (length(trim(email)) > 0);

-- Add unique constraint to prevent duplicate page numbers per story
-- This ensures each story has unique page numbers
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_unique_page_number 
  UNIQUE (story_id, page_number);

-- Add constraint to ensure updated_at is always >= created_at
ALTER TABLE public.stories
  ADD CONSTRAINT stories_updated_after_created 
  CHECK (updated_at >= created_at);

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_updated_after_created 
  CHECK (updated_at >= created_at);

-- Add constraint for audio_id format (if it's a UUID or path)
-- Adjust this based on your actual audio_id format
-- ALTER TABLE public.stories
--   ADD CONSTRAINT stories_audio_id_format 
--   CHECK (audio_id IS NULL OR audio_id ~ '^[a-zA-Z0-9\-_/\.]+$');

-- Add constraint for style_id format (if it follows a specific pattern)
-- Adjust this based on your actual style_id format
-- ALTER TABLE public.stories
--   ADD CONSTRAINT stories_style_id_format 
--   CHECK (style_id IS NULL OR style_id ~ '^[a-zA-Z0-9\-_]+$');

-- Add constraint to limit title length (prevent extremely long titles)
ALTER TABLE public.stories
  ADD CONSTRAINT stories_title_length 
  CHECK (length(title) <= 500);

-- Add constraint to limit narration length (prevent extremely long narrations)
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_narration_length 
  CHECK (length(narration) <= 5000);

-- Add constraint to limit image_prompt length
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_image_prompt_length 
  CHECK (length(image_prompt) <= 2000);

-- Add constraint to limit slide_title length
ALTER TABLE public.story_pages
  ADD CONSTRAINT story_pages_slide_title_length 
  CHECK (slide_title IS NULL OR length(slide_title) <= 200);

-- Add constraint for full_name length
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_full_name_length 
  CHECK (full_name IS NULL OR length(full_name) <= 200);

-- Add constraint for avatar_url format (must be a valid URL if provided)
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_avatar_url_format 
  CHECK (
    avatar_url IS NULL OR 
    avatar_url ~* '^https?://[^\s/$.?#].[^\s]*$'
  );

-- Add index to support the unique constraint on page_number
-- This is already covered by idx_story_pages_story_page, but we'll ensure it exists
CREATE INDEX IF NOT EXISTS idx_story_pages_story_page_unique 
  ON public.story_pages(story_id, page_number);

-- Add comment to tables for documentation
COMMENT ON TABLE public.profiles IS 'User profiles extending auth.users with additional metadata';
COMMENT ON TABLE public.stories IS 'User-created stories with metadata and audio references';
COMMENT ON TABLE public.story_pages IS 'Individual pages/slides within a story';

-- Add comments to important columns
COMMENT ON COLUMN public.stories.user_id IS 'Foreign key to profiles.id, owner of the story';
COMMENT ON COLUMN public.stories.audio_id IS 'Reference to audio file in storage';
COMMENT ON COLUMN public.story_pages.story_id IS 'Foreign key to stories.id';
COMMENT ON COLUMN public.story_pages.start_time IS 'Audio playback start time in seconds for this page';
COMMENT ON COLUMN public.story_pages.image_data IS 'Base64 encoded image data or URL to image';

