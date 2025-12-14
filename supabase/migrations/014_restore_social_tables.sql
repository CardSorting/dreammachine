-- Restore social interaction tables
-- Migration 009 incorrectly dropped these tables, but they are still needed
-- for social features (comments, bookmarks, likes) on stories/videos

-- ============================================================================
-- Recreate story_comments table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.story_comments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  parent_id UUID REFERENCES public.story_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================================================
-- Recreate story_bookmarks table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.story_bookmarks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(story_id, user_id)
);

-- ============================================================================
-- Recreate story_likes table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.story_likes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(story_id, user_id)
);

-- ============================================================================
-- Create indexes for performance
-- ============================================================================

-- Story comments indexes
CREATE INDEX IF NOT EXISTS idx_story_comments_story_id 
  ON public.story_comments(story_id);
CREATE INDEX IF NOT EXISTS idx_story_comments_user_id 
  ON public.story_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_story_comments_parent_id 
  ON public.story_comments(parent_id) 
  WHERE parent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_story_comments_created_at 
  ON public.story_comments(created_at DESC);

-- Story bookmarks indexes
CREATE INDEX IF NOT EXISTS idx_story_bookmarks_story_id 
  ON public.story_bookmarks(story_id);
CREATE INDEX IF NOT EXISTS idx_story_bookmarks_user_id 
  ON public.story_bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_story_bookmarks_created_at 
  ON public.story_bookmarks(created_at DESC);

-- Story likes indexes
CREATE INDEX IF NOT EXISTS idx_story_likes_story_id 
  ON public.story_likes(story_id);
CREATE INDEX IF NOT EXISTS idx_story_likes_user_id 
  ON public.story_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_story_likes_created_at 
  ON public.story_likes(created_at DESC);

-- ============================================================================
-- Enable Row Level Security
-- ============================================================================

ALTER TABLE public.story_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_likes ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies for story_comments
-- ============================================================================

-- Anyone can view comments on public stories
CREATE POLICY "Public story comments are viewable by everyone"
  ON public.story_comments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_comments.story_id
      AND stories.is_public = true
    )
  );

-- Authenticated users can view their own comments
CREATE POLICY "Users can view their own comments"
  ON public.story_comments FOR SELECT
  USING (auth.uid() = user_id);

-- Authenticated users can create comments on public stories
CREATE POLICY "Users can create comments on public stories"
  ON public.story_comments FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_comments.story_id
      AND stories.is_public = true
    )
  );

-- Users can update their own comments
CREATE POLICY "Users can update their own comments"
  ON public.story_comments FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own comments
CREATE POLICY "Users can delete their own comments"
  ON public.story_comments FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- RLS Policies for story_bookmarks
-- ============================================================================

-- Users can only view their own bookmarks
CREATE POLICY "Users can view their own bookmarks"
  ON public.story_bookmarks FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create their own bookmarks
CREATE POLICY "Users can create their own bookmarks"
  ON public.story_bookmarks FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own bookmarks
CREATE POLICY "Users can delete their own bookmarks"
  ON public.story_bookmarks FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- RLS Policies for story_likes
-- ============================================================================

-- Anyone can view likes on public stories (for counts)
CREATE POLICY "Public story likes are viewable by everyone"
  ON public.story_likes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_likes.story_id
      AND stories.is_public = true
    )
  );

-- Authenticated users can view their own likes
CREATE POLICY "Users can view their own likes"
  ON public.story_likes FOR SELECT
  USING (auth.uid() = user_id);

-- Authenticated users can create likes on public stories
CREATE POLICY "Users can create likes on public stories"
  ON public.story_likes FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_likes.story_id
      AND stories.is_public = true
    )
  );

-- Users can delete their own likes
CREATE POLICY "Users can delete their own likes"
  ON public.story_likes FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE public.story_comments IS 'Comments on stories/videos with support for nested replies';
COMMENT ON TABLE public.story_bookmarks IS 'User bookmarks for stories/videos';
COMMENT ON TABLE public.story_likes IS 'User likes on stories/videos';
