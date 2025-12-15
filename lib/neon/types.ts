/**
 * Database types for Neon PostgreSQL
 * Extracted from the original Supabase schema
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Profile = {
  id: string
  email: string
  username: string | null
  full_name: string | null
  bio: string | null
  avatar_url: string | null
  follower_count: number
  following_count: number
  story_count: number
  created_at: string
  updated_at: string
}

export type Story = {
  id: string
  user_id: string
  title: string
  audio_id: string | null
  style_id: string | null
  is_public: boolean
  has_video: boolean
  video_url: string | null
  video_thumbnail_url: string | null
  video_description: string | null
  video_duration: number | null
  video_views: number
  view_count: number
  like_count: number
  comment_count: number
  bookmark_count: number
  share_token: string | null
  created_at: string
  updated_at: string
}

export type StoryPage = {
  id: string
  story_id: string
  page_number: number
  narration: string
  image_prompt: string
  image_data: string | null
  slide_title: string | null
  start_time: number | null
  created_at: string
}

export type StoryLike = {
  id: string
  story_id: string
  user_id: string
  created_at: string
}

export type StoryComment = {
  id: string
  story_id: string
  user_id: string
  content: string
  parent_id: string | null
  created_at: string
  updated_at: string
}

export type UserFollow = {
  id: string
  follower_id: string
  following_id: string
  created_at: string
}

export type StoryBookmark = {
  id: string
  story_id: string
  user_id: string
  created_at: string
}

export type Hashtag = {
  id: string
  name: string
  usage_count: number
  created_at: string
  updated_at: string
}

export type StoryHashtag = {
  id: string
  story_id: string
  hashtag_id: string
  created_at: string
}

export type GeminiUsage = {
  id: string
  user_id: string
  call_type: string
  metadata: Json
  created_at: string
}

// Helper types for database operations
export type ProfileInsert = Omit<Profile, 'created_at' | 'updated_at'> & {
  created_at?: string
  updated_at?: string
}

export type ProfileUpdate = Partial<Omit<Profile, 'id' | 'created_at'>> & {
  updated_at?: string
}

export type StoryInsert = Omit<Story, 'created_at' | 'updated_at'> & {
  created_at?: string
  updated_at?: string
}

export type StoryUpdate = Partial<Omit<Story, 'id' | 'created_at'>> & {
  updated_at?: string
}

export type StoryPageInsert = Omit<StoryPage, 'created_at'> & {
  created_at?: string
}

export type StoryPageUpdate = Partial<Omit<StoryPage, 'id' | 'story_id' | 'created_at'>>

export type StoryLikeInsert = Omit<StoryLike, 'id' | 'created_at'> & {
  id?: string
  created_at?: string
}

export type StoryCommentInsert = Omit<StoryComment, 'id' | 'created_at' | 'updated_at'> & {
  id?: string
  created_at?: string
  updated_at?: string
}

export type StoryCommentUpdate = Partial<Omit<StoryComment, 'id' | 'story_id' | 'user_id' | 'created_at'>> & {
  updated_at?: string
}

export type UserFollowInsert = Omit<UserFollow, 'id' | 'created_at'> & {
  id?: string
  created_at?: string
}

export type StoryBookmarkInsert = Omit<StoryBookmark, 'id' | 'created_at'> & {
  id?: string
  created_at?: string
}

export type HashtagInsert = Omit<Hashtag, 'id' | 'created_at' | 'updated_at'> & {
  id?: string
  created_at?: string
  updated_at?: string
}

export type HashtagUpdate = Partial<Omit<Hashtag, 'id' | 'created_at'>> & {
  updated_at?: string
}

export type StoryHashtagInsert = Omit<StoryHashtag, 'id' | 'created_at'> & {
  id?: string
  created_at?: string
}

export type GeminiUsageInsert = Omit<GeminiUsage, 'id' | 'created_at'> & {
  id?: string
  created_at?: string
}
