-- Update RLS policies for image_generations to allow public viewing
-- Images are automatically published as posts on user profiles

-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Users can view own image generations" ON public.image_generations;

-- Create new policy that allows public viewing of all image generations
-- (since images are automatically published as posts)
CREATE POLICY "Anyone can view image generations"
  ON public.image_generations FOR SELECT
  USING (true);

-- Keep other policies as-is (users can only create/update/delete their own)
