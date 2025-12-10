-- Add TikTok-like social features
-- This migration adds likes, comments, follows, bookmarks, and related functionality

-- ============================================================================
-- Update existing tables with denormalized counts
-- ============================================================================

-- Add social engagement counts to stories table
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS like_count INTEGER DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS comment_count INTEGER DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS bookmark_count INTEGER DEFAULT 0 NOT NULL;

-- Add constraints to ensure counts are non-negative
ALTER TABLE public.stories
  ADD CONSTRAINT stories_like_count_non_negative 
  CHECK (like_count >= 0),
  ADD CONSTRAINT stories_comment_count_non_negative 
  CHECK (comment_count >= 0),
  ADD CONSTRAINT stories_bookmark_count_non_negative 
  CHECK (bookmark_count >= 0);

-- Add social profile fields to profiles table
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS follower_count INTEGER DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS following_count INTEGER DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS story_count INTEGER DEFAULT 0 NOT NULL;

-- Add constraints to ensure counts are non-negative
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_follower_count_non_negative 
  CHECK (follower_count >= 0),
  ADD CONSTRAINT profiles_following_count_non_negative 
  CHECK (following_count >= 0),
  ADD CONSTRAINT profiles_story_count_non_negative 
  CHECK (story_count >= 0);

-- Create index for username lookups
CREATE INDEX IF NOT EXISTS idx_profiles_username 
  ON public.profiles(username) 
  WHERE username IS NOT NULL;

-- ============================================================================
-- Create new social interaction tables
-- ============================================================================

-- Story likes table
CREATE TABLE IF NOT EXISTS public.story_likes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(story_id, user_id)
);

-- Story comments table
CREATE TABLE IF NOT EXISTS public.story_comments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  parent_id UUID REFERENCES public.story_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- User follows table
CREATE TABLE IF NOT EXISTS public.user_follows (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  follower_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  following_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(follower_id, following_id),
  CHECK (follower_id != following_id)
);

-- Story bookmarks table
CREATE TABLE IF NOT EXISTS public.story_bookmarks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(story_id, user_id)
);

-- ============================================================================
-- Create indexes for performance
-- ============================================================================

-- Story likes indexes
CREATE INDEX IF NOT EXISTS idx_story_likes_story_id 
  ON public.story_likes(story_id);
CREATE INDEX IF NOT EXISTS idx_story_likes_user_id 
  ON public.story_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_story_likes_created_at 
  ON public.story_likes(created_at DESC);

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

-- User follows indexes
CREATE INDEX IF NOT EXISTS idx_user_follows_follower_id 
  ON public.user_follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_user_follows_following_id 
  ON public.user_follows(following_id);
CREATE INDEX IF NOT EXISTS idx_user_follows_created_at 
  ON public.user_follows(created_at DESC);

-- Story bookmarks indexes
CREATE INDEX IF NOT EXISTS idx_story_bookmarks_story_id 
  ON public.story_bookmarks(story_id);
CREATE INDEX IF NOT EXISTS idx_story_bookmarks_user_id 
  ON public.story_bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_story_bookmarks_created_at 
  ON public.story_bookmarks(created_at DESC);

-- Indexes for feed queries
CREATE INDEX IF NOT EXISTS idx_stories_like_count 
  ON public.stories(like_count DESC) 
  WHERE is_public = true;
CREATE INDEX IF NOT EXISTS idx_stories_comment_count 
  ON public.stories(comment_count DESC) 
  WHERE is_public = true;
CREATE INDEX IF NOT EXISTS idx_stories_created_at_public 
  ON public.stories(created_at DESC) 
  WHERE is_public = true;

-- ============================================================================
-- Enable Row Level Security
-- ============================================================================

ALTER TABLE public.story_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_bookmarks ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies for story_likes
-- ============================================================================

-- Anyone can view likes on public stories
CREATE POLICY "Public story likes are viewable by everyone"
  ON public.story_likes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories
      WHERE stories.id = story_likes.story_id
      AND stories.is_public = true
    )
  );

-- Authenticated users can view their own likes on private stories
CREATE POLICY "Users can view own likes"
  ON public.story_likes FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create likes on public stories or their own stories
CREATE POLICY "Users can like public stories"
  ON public.story_likes FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (
      EXISTS (
        SELECT 1 FROM public.stories
        WHERE stories.id = story_likes.story_id
        AND stories.is_public = true
      )
      OR EXISTS (
        SELECT 1 FROM public.stories
        WHERE stories.id = story_likes.story_id
        AND stories.user_id = auth.uid()
      )
    )
  );

-- Users can delete their own likes
CREATE POLICY "Users can delete own likes"
  ON public.story_likes FOR DELETE
  USING (auth.uid() = user_id);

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

-- Authenticated users can view their own comments on private stories
CREATE POLICY "Users can view own comments"
  ON public.story_comments FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create comments on public stories or their own stories
CREATE POLICY "Users can comment on public stories"
  ON public.story_comments FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (
      EXISTS (
        SELECT 1 FROM public.stories
        WHERE stories.id = story_comments.story_id
        AND stories.is_public = true
      )
      OR EXISTS (
        SELECT 1 FROM public.stories
        WHERE stories.id = story_comments.story_id
        AND stories.user_id = auth.uid()
      )
    )
  );

-- Users can update their own comments
CREATE POLICY "Users can update own comments"
  ON public.story_comments FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own comments
CREATE POLICY "Users can delete own comments"
  ON public.story_comments FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- RLS Policies for user_follows
-- ============================================================================

-- Anyone can view follow relationships (for public profiles)
CREATE POLICY "Follow relationships are viewable by everyone"
  ON public.user_follows FOR SELECT
  USING (true);

-- Users can create follow relationships
CREATE POLICY "Users can follow others"
  ON public.user_follows FOR INSERT
  WITH CHECK (auth.uid() = follower_id);

-- Users can delete their own follow relationships
CREATE POLICY "Users can unfollow others"
  ON public.user_follows FOR DELETE
  USING (auth.uid() = follower_id);

-- ============================================================================
-- RLS Policies for story_bookmarks
-- ============================================================================

-- Users can only view their own bookmarks
CREATE POLICY "Users can view own bookmarks"
  ON public.story_bookmarks FOR SELECT
  USING (auth.uid() = user_id);

-- Users can bookmark public stories or their own stories
CREATE POLICY "Users can bookmark stories"
  ON public.story_bookmarks FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (
      EXISTS (
        SELECT 1 FROM public.stories
        WHERE stories.id = story_bookmarks.story_id
        AND stories.is_public = true
      )
      OR EXISTS (
        SELECT 1 FROM public.stories
        WHERE stories.id = story_bookmarks.story_id
        AND stories.user_id = auth.uid()
      )
    )
  );

-- Users can delete their own bookmarks
CREATE POLICY "Users can delete own bookmarks"
  ON public.story_bookmarks FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- Update RLS policies for profiles to allow public viewing
-- ============================================================================

-- Allow public viewing of profiles
CREATE POLICY "Profiles are viewable by everyone"
  ON public.profiles FOR SELECT
  USING (true);

-- ============================================================================
-- Database Functions for Atomic Operations
-- ============================================================================

-- Increment story like count
CREATE OR REPLACE FUNCTION public.increment_story_likes(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET like_count = like_count + 1
  WHERE id = story_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Decrement story like count
CREATE OR REPLACE FUNCTION public.decrement_story_likes(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET like_count = GREATEST(like_count - 1, 0)
  WHERE id = story_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Increment story comment count
CREATE OR REPLACE FUNCTION public.increment_story_comments(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET comment_count = comment_count + 1
  WHERE id = story_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Decrement story comment count
CREATE OR REPLACE FUNCTION public.decrement_story_comments(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET comment_count = GREATEST(comment_count - 1, 0)
  WHERE id = story_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Increment user follower count
CREATE OR REPLACE FUNCTION public.increment_user_followers(user_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET follower_count = follower_count + 1
  WHERE id = user_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Decrement user follower count
CREATE OR REPLACE FUNCTION public.decrement_user_followers(user_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET follower_count = GREATEST(follower_count - 1, 0)
  WHERE id = user_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Increment user following count
CREATE OR REPLACE FUNCTION public.increment_user_following(user_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET following_count = following_count + 1
  WHERE id = user_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Decrement user following count
CREATE OR REPLACE FUNCTION public.decrement_user_following(user_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET following_count = GREATEST(following_count - 1, 0)
  WHERE id = user_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Increment story bookmark count
CREATE OR REPLACE FUNCTION public.increment_story_bookmarks(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET bookmark_count = bookmark_count + 1
  WHERE id = story_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Decrement story bookmark count
CREATE OR REPLACE FUNCTION public.decrement_story_bookmarks(story_id_param UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.stories
  SET bookmark_count = GREATEST(bookmark_count - 1, 0)
  WHERE id = story_id_param;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Calculate trending score for a story
-- Formula: (likes * 2 + comments * 3 + views * 0.1 + bookmarks * 1.5) / (hours_since_creation + 1)
CREATE OR REPLACE FUNCTION public.calculate_story_score(story_id_param UUID)
RETURNS NUMERIC AS $$
DECLARE
  story_record RECORD;
  hours_since_creation NUMERIC;
  engagement_score NUMERIC;
BEGIN
  SELECT 
    like_count,
    comment_count,
    view_count,
    bookmark_count,
    created_at
  INTO story_record
  FROM public.stories
  WHERE id = story_id_param AND is_public = true;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  -- Calculate hours since creation
  hours_since_creation := EXTRACT(EPOCH FROM (NOW() - story_record.created_at)) / 3600.0;

  -- Calculate engagement score
  engagement_score := 
    (story_record.like_count * 2.0) +
    (story_record.comment_count * 3.0) +
    (COALESCE(story_record.view_count, 0) * 0.1) +
    (story_record.bookmark_count * 1.5);

  -- Return score with time decay
  RETURN engagement_score / (hours_since_creation + 1.0);
END;
$$ LANGUAGE plpgsql STABLE;

-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION public.increment_story_likes(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_story_likes(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_story_comments(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_story_comments(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_user_followers(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_user_followers(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_user_following(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_user_following(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_story_bookmarks(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_story_bookmarks(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_story_score(UUID) TO anon, authenticated;

-- ============================================================================
-- Triggers for automatic count updates
-- ============================================================================

-- Trigger function to update comment updated_at
CREATE OR REPLACE FUNCTION public.update_comment_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_story_comments_updated_at
  BEFORE UPDATE ON public.story_comments
  FOR EACH ROW EXECUTE FUNCTION public.update_comment_updated_at();

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE public.story_likes IS 'Tracks user likes on stories';
COMMENT ON TABLE public.story_comments IS 'Comments and replies on stories';
COMMENT ON TABLE public.user_follows IS 'User follow relationships';
COMMENT ON TABLE public.story_bookmarks IS 'User bookmarked stories';
COMMENT ON COLUMN public.stories.like_count IS 'Denormalized count of likes';
COMMENT ON COLUMN public.stories.comment_count IS 'Denormalized count of comments';
COMMENT ON COLUMN public.stories.bookmark_count IS 'Denormalized count of bookmarks';
COMMENT ON COLUMN public.profiles.username IS 'Public username/handle';
COMMENT ON COLUMN public.profiles.bio IS 'User bio';
COMMENT ON COLUMN public.profiles.follower_count IS 'Denormalized count of followers';
COMMENT ON COLUMN public.profiles.following_count IS 'Denormalized count of following';
COMMENT ON COLUMN public.profiles.story_count IS 'Denormalized count of stories';
