/**
 * Feed algorithm queries
 * 
 * This module provides feed algorithms for personalized content discovery:
 * - Trending stories (based on engagement score)
 * - Following feed (stories from followed users)
 * - For You feed (personalized algorithm)
 */

import { createClient } from '../../server';
import { getServerUser, requireServerUserId } from '../../auth/server';
import { DatabaseError, handleDatabaseError } from '../../errors';
import type { Database } from '../../types';
import type { StoryRow } from '../../shared/types';
import * as imageQueries from '../queries/images';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export interface FeedStory extends StoryRow {
  creator_name: string | null;
  creator_avatar: string | null;
  creator_username: string | null;
  creator_id: string;
  trending_score?: number;
  createdAt?: string;
}

export interface FeedImagePost {
  id: string;
  storyId: string;
  userId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string | null;
  finalPrompt: string;
  imageUrl: string;
  format: 'square' | 'portrait';
  model: string;
  generationTimeMs: number | null;
  createdAt: string;
  storyTitle?: string;
  creator_name: string | null;
  creator_avatar: string | null;
  creator_username: string | null;
  creator_id: string;
  trending_score?: number;
}

export interface FeedOptions {
  limit?: number;
  offset?: number;
}

/**
 * Get trending stories sorted by engagement score
 * 
 * @param options - Feed options
 * @returns Array of trending stories with scores
 * @throws {DatabaseError} If query fails
 */
export async function getTrendingStories(
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
  } = options;

  // Get all public stories with their engagement data
  const { data: stories, error } = await supabase
    .from('stories')
    .select(`
      *,
      profiles!stories_user_id_fkey (
        id,
        full_name,
        username,
        avatar_url
      )
    `)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit * 3); // Get more to calculate scores

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!stories || stories.length === 0) {
    return [];
  }

  // Calculate trending scores for each story
  const storiesWithScores = await Promise.all(
    (stories as any[]).map(async (story: any) => {
      const { data: scoreData, error: scoreError } = await supabase.rpc(
        'calculate_story_score',
        { story_id_param: story.id }
      );

      if (scoreError) {
        console.error('Error calculating score:', scoreError);
        return { ...story, trending_score: 0 };
      }

      return {
        ...story,
        trending_score: scoreData || 0,
        creator_name: story.profiles?.full_name || null,
        creator_avatar: story.profiles?.avatar_url || null,
        creator_username: story.profiles?.username || null,
        creator_id: story.profiles?.id || story.user_id,
      };
    })
  );

  // Sort by trending score and return top results
  storiesWithScores.sort((a, b) => (b.trending_score || 0) - (a.trending_score || 0));

  return storiesWithScores.slice(0, limit).map((story) => {
    const { profiles, ...storyData } = story;
    return storyData;
  }) as FeedStory[];
}

/**
 * Get stories from users that the current user follows
 * 
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of stories from followed users
 * @throws {DatabaseError} If query fails
 */
export async function getFollowingFeed(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
  } = options;

  // Get users that the current user follows
  const { data: follows, error: followsError } = await supabase
    .from('user_follows')
    .select('following_id')
    .eq('follower_id', userId);

  if (followsError) {
    throw handleDatabaseError(followsError);
  }

  if (!follows || follows.length === 0) {
    return [];
  }

  const followingIds = follows.map(f => f.following_id);

  // Get public stories from followed users
  const { data: stories, error } = await supabase
    .from('stories')
    .select(`
      *,
      profiles!stories_user_id_fkey (
        id,
        full_name,
        username,
        avatar_url
      )
    `)
    .in('user_id', followingIds)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (stories || []).map((story: any) => ({
    ...story,
    creator_name: story.profiles?.full_name || null,
    creator_avatar: story.profiles?.avatar_url || null,
    creator_username: story.profiles?.username || null,
    creator_id: story.profiles?.id || story.user_id,
  })) as FeedStory[];
}

/**
 * Get personalized "For You" feed
 * Algorithm: 40% from followed users, 30% trending, 20% based on liked styles, 10% new stories
 * 
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of personalized stories
 * @throws {DatabaseError} If query fails
 */
export async function getFeedStories(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
  } = options;

  const feedStories: FeedStory[] = [];
  const storyIds = new Set<string>();

  // 40% from followed users
  const followingCount = Math.floor(limit * 0.4);
  if (followingCount > 0) {
    try {
      const followingStories = await getFollowingFeed(userId, {
        limit: followingCount,
        offset: 0,
      });
      followingStories.forEach((story) => {
        if (!storyIds.has(story.id)) {
          feedStories.push(story);
          storyIds.add(story.id);
        }
      });
    } catch (error) {
      console.error('Error fetching following feed:', error);
    }
  }

  // 30% trending stories
  const trendingCount = Math.floor(limit * 0.3);
  if (trendingCount > 0 && feedStories.length < limit) {
    try {
      const trendingStories = await getTrendingStories({
        limit: trendingCount * 2, // Get more to filter out duplicates
        offset: 0,
      });
      trendingStories.forEach((story) => {
        if (!storyIds.has(story.id) && feedStories.length < limit) {
          feedStories.push(story);
          storyIds.add(story.id);
        }
      });
    } catch (error) {
      console.error('Error fetching trending stories:', error);
    }
  }

  // 20% based on user's liked styles/categories
  const styleCount = Math.floor(limit * 0.2);
  if (styleCount > 0 && feedStories.length < limit) {
    try {
      // Get user's liked stories to determine preferred styles
      const { data: likedStories, error: likedError } = await supabase
        .from('story_likes')
        .select(`
          stories!inner (
            id,
            style_id,
            user_id,
            is_public,
            profiles!stories_user_id_fkey (
              id,
              full_name,
              username,
              avatar_url
            )
          )
        `)
        .eq('user_id', userId)
        .limit(50);

      if (!likedError && likedStories && likedStories.length > 0) {
        // Extract unique style IDs from liked stories
        const styleIds = new Set<string>();
        (likedStories as any[]).forEach((like: any) => {
          if (like.stories?.style_id) {
            styleIds.add(like.stories.style_id);
          }
        });

        if (styleIds.size > 0) {
          // Get stories with similar styles
          const { data: styleStories, error: styleError } = await supabase
            .from('stories')
            .select(`
              *,
              profiles!stories_user_id_fkey (
                id,
                full_name,
                username,
                avatar_url
              )
            `)
            .in('style_id', Array.from(styleIds))
            .eq('is_public', true)
            .neq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(styleCount * 3);

          if (!styleError && styleStories) {
            (styleStories as any[]).forEach((story: any) => {
              if (!storyIds.has(story.id) && feedStories.length < limit) {
                feedStories.push({
                  ...story,
                  creator_name: story.profiles?.full_name || null,
                  creator_avatar: story.profiles?.avatar_url || null,
                  creator_username: story.profiles?.username || null,
                  creator_id: story.profiles?.id || story.user_id,
                });
                storyIds.add(story.id);
              }
            });
          }
        }
      }
    } catch (error) {
      console.error('Error fetching style-based stories:', error);
    }
  }

  // 10% new stories from non-followed users
  const newCount = Math.floor(limit * 0.1);
  if (newCount > 0 && feedStories.length < limit) {
    try {
      // Get list of followed user IDs
      const { data: follows } = await supabase
        .from('user_follows')
        .select('following_id')
        .eq('follower_id', userId);

      const followingIds = follows ? follows.map((f) => f.following_id) : [];
      const excludeIds = [...followingIds, userId];

      let query = supabase
        .from('stories')
        .select(`
          *,
          profiles!stories_user_id_fkey (
            id,
            full_name,
            username,
            avatar_url
          )
        `)
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(newCount * 3);

      const { data: newStories, error: newError } = await query;

      if (!newError && newStories) {
        (newStories as any[]).forEach((story: any) => {
          if (!storyIds.has(story.id) && !excludeIds.includes(story.user_id) && feedStories.length < limit) {
            feedStories.push({
              ...story,
              creator_name: story.profiles?.full_name || null,
              creator_avatar: story.profiles?.avatar_url || null,
              creator_username: story.profiles?.username || null,
              creator_id: story.profiles?.id || story.user_id,
            });
            storyIds.add(story.id);
          }
        });
      }
    } catch (error) {
      console.error('Error fetching new stories:', error);
    }
  }

  // Fill remaining slots with any public stories if needed
  if (feedStories.length < limit) {
    const remaining = limit - feedStories.length;
    const { data: fillStories, error: fillError } = await supabase
      .from('stories')
      .select(`
        *,
        profiles!stories_user_id_fkey (
          id,
          full_name,
          username,
          avatar_url
        )
      `)
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(remaining * 2);

    if (!fillError && fillStories) {
      (fillStories as any[]).forEach((story: any) => {
        if (!storyIds.has(story.id) && feedStories.length < limit) {
          feedStories.push({
            ...story,
            creator_name: story.profiles?.full_name || null,
            creator_avatar: story.profiles?.avatar_url || null,
            creator_username: story.profiles?.username || null,
            creator_id: story.profiles?.id || story.user_id,
          });
          storyIds.add(story.id);
        }
      });
    }
  }

  // Shuffle the feed for variety (optional - can be removed for deterministic ordering)
  // For now, we'll keep it ordered: following first, then trending, etc.

  return feedStories.slice(offset, offset + limit);
}

/**
 * Get personalized "For You" feed including both stories and images
 * 
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of mixed feed items (stories and images)
 * @throws {DatabaseError} If query fails
 */
export async function getFeedWithImages(
  userId: string,
  options: FeedOptions = {}
): Promise<Array<FeedStory | FeedImagePost>> {
  const {
    limit = 20,
    offset = 0,
  } = options;

  const feedItems: Array<FeedStory | FeedImagePost> = [];
  const itemIds = new Set<string>();

  // Get 50% stories, 50% images
  const storyLimit = Math.floor(limit * 0.5);
  const imageLimit = limit - storyLimit;

  // Get stories
  if (storyLimit > 0) {
    try {
      const stories = await getFeedStories(userId, { limit: storyLimit, offset: 0 });
      stories.forEach((story) => {
        if (!itemIds.has(`story-${story.id}`)) {
          feedItems.push(story);
          itemIds.add(`story-${story.id}`);
        }
      });
    } catch (error) {
      console.error('Error fetching stories for feed:', error);
    }
  }

  // Get images
  if (imageLimit > 0 && feedItems.length < limit) {
    try {
      const images = await getTrendingImagePosts({ limit: imageLimit, offset: 0 });
      images.forEach((image: FeedImagePost) => {
        if (!itemIds.has(`image-${image.id}`) && feedItems.length < limit) {
          feedItems.push(image);
          itemIds.add(`image-${image.id}`);
        }
      });
    } catch (error) {
      console.error('Error fetching images for feed:', error);
    }
  }

  // Sort by creation date (newest first)
  feedItems.sort((a, b) => {
    const aDate = new Date(('createdAt' in a ? a.createdAt : a.created_at) || 0).getTime();
    const bDate = new Date(('createdAt' in b ? b.createdAt : b.created_at) || 0).getTime();
    return bDate - aDate;
  });

  return feedItems.slice(offset, offset + limit);
}

/**
 * Get public profile by user ID (for public profile pages)
 * 
 * @param userId - User ID
 * @returns Public profile, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getPublicProfile(userId: string): Promise<ProfileRow | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Profile not found
    }
    throw handleDatabaseError(error);
  }

  return data;
}

/**
 * Get public stories by user ID
 * 
 * @param userId - User ID
 * @param options - Feed options
 * @returns Array of public stories by the user
 * @throws {DatabaseError} If query fails
 */
export async function getUserPublicStories(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedStory[]> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
  } = options;

  const { data: stories, error } = await supabase
    .from('stories')
    .select(`
      *,
      profiles!stories_user_id_fkey (
        id,
        full_name,
        username,
        avatar_url
      )
    `)
    .eq('user_id', userId)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (stories || []).map((story: any) => ({
    ...story,
    creator_name: story.profiles?.full_name || null,
    creator_avatar: story.profiles?.avatar_url || null,
    creator_username: story.profiles?.username || null,
    creator_id: story.profiles?.id || story.user_id,
  })) as FeedStory[];
}

/**
 * Get trending image posts sorted by creation date
 * 
 * @param options - Feed options
 * @returns Array of trending image posts
 * @throws {DatabaseError} If query fails
 */
export async function getTrendingImagePosts(
  options: FeedOptions = {}
): Promise<FeedImagePost[]> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
  } = options;

  // Get all image generations with user info
  // Note: image_generations table is not in generated types yet, using type assertion
  const { data: images, error } = await (supabase as any)
    .from('image_generations')
    .select(`
      *,
      profiles!image_generations_user_id_fkey (
        id,
        full_name,
        username,
        avatar_url
      ),
      stories (
        id,
        title
      )
    `)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (images || []).map((img: any) => ({
    id: img.id,
    storyId: img.story_id,
    userId: img.user_id,
    pageIndex: img.page_index,
    imagePrompt: img.image_prompt,
    styleModifier: img.style_modifier,
    finalPrompt: img.final_prompt,
    imageUrl: img.image_url,
    format: img.format as 'square' | 'portrait',
    model: img.model,
    generationTimeMs: img.generation_time_ms,
    createdAt: img.created_at,
    storyTitle: img.stories?.title || undefined,
    creator_name: img.profiles?.full_name || null,
    creator_avatar: img.profiles?.avatar_url || null,
    creator_username: img.profiles?.username || null,
    creator_id: img.profiles?.id || img.user_id,
  })) as FeedImagePost[];
}

/**
 * Get image posts from followed users
 * 
 * @param userId - Current user ID
 * @param options - Feed options
 * @returns Array of image posts from followed users
 * @throws {DatabaseError} If query fails
 */
export async function getFollowingImagePosts(
  userId: string,
  options: FeedOptions = {}
): Promise<FeedImagePost[]> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
  } = options;

  // Get users that the current user follows
  const { data: follows, error: followsError } = await supabase
    .from('user_follows')
    .select('following_id')
    .eq('follower_id', userId);

  if (followsError) {
    throw handleDatabaseError(followsError);
  }

  if (!follows || follows.length === 0) {
    return [];
  }

  const followingIds = follows.map(f => f.following_id);

  // Get image posts from followed users
  // Note: image_generations table is not in generated types yet, using type assertion
  const { data: images, error } = await (supabase as any)
    .from('image_generations')
    .select(`
      *,
      profiles!image_generations_user_id_fkey (
        id,
        full_name,
        username,
        avatar_url
      ),
      stories (
        id,
        title
      )
    `)
    .in('user_id', followingIds)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (images || []).map((img: any) => ({
    id: img.id,
    storyId: img.story_id,
    userId: img.user_id,
    pageIndex: img.page_index,
    imagePrompt: img.image_prompt,
    styleModifier: img.style_modifier,
    finalPrompt: img.final_prompt,
    imageUrl: img.image_url,
    format: img.format as 'square' | 'portrait',
    model: img.model,
    generationTimeMs: img.generation_time_ms,
    createdAt: img.created_at,
    storyTitle: img.stories?.title || undefined,
    creator_name: img.profiles?.full_name || null,
    creator_avatar: img.profiles?.avatar_url || null,
    creator_username: img.profiles?.username || null,
    creator_id: img.profiles?.id || img.user_id,
  })) as FeedImagePost[];
}
