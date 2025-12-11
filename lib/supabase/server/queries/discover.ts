/**
 * Discovery queries for individual slides
 * 
 * This module provides queries to fetch individual slides from public stories
 * for the Instagram-style discovery feature.
 */

import { createClient } from '../../server';
import { DatabaseError, handleDatabaseError } from '../../errors';
import type { Database } from '../../types';

// StoryPageRow type removed - videos don't have pages
type StoryRow = Database['public']['Tables']['stories']['Row'];
type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export interface DiscoverSlideRow {
  story_id: string;
  page_number: number;
  image_data: string | null;
  slide_title: string | null;
  narration: string;
  story_title: string;
  creator_name: string | null;
  creator_avatar: string | null;
  creator_username: string | null;
  creator_id: string;
  like_count: number;
  view_count: number;
  comment_count: number;
  trending_score?: number;
}

export interface DiscoverOptions {
  limit?: number;
  offset?: number;
  sortBy?: 'trending' | 'recent' | 'popular';
}

/**
 * Get discoverable slides from public stories
 * 
 * Flattens stories into individual slides with metadata for grid display.
 * 
 * @param options - Discovery options
 * @returns Array of discoverable slides
 * @throws {DatabaseError} If query fails
 */
export async function getDiscoverSlides(
  options: DiscoverOptions = {}
): Promise<DiscoverSlideRow[]> {
  const supabase = await createClient();

  const {
    limit = 50,
    offset = 0,
    sortBy = 'trending',
  } = options;

  // First, get public stories with their engagement data
  const { data: stories, error: storiesError } = await supabase
    .from('stories')
    .select(`
      id,
      title,
      is_public,
      view_count,
      created_at,
      user_id,
      profiles!stories_user_id_fkey (
        id,
        full_name,
        username,
        avatar_url
      )
    `)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(limit * 2); // Get more stories to ensure we have enough slides

  if (storiesError) {
    throw handleDatabaseError(storiesError);
  }

  if (!stories || stories.length === 0) {
    return [];
  }

  const storyIds = stories.map((s: any) => s.id);

  // Videos don't have pages - use video thumbnails instead
  // Filter to only stories with videos
  const videosWithThumbnails = stories.filter((s: any) => s.has_video && s.video_thumbnail_url);
  
  if (videosWithThumbnails.length === 0) {
    return [];
  }

  // Get engagement stats for stories
  // Note: story_likes and story_comments tables were removed
  // Use counts from stories table instead
  const storyEngagementPromises = storyIds.map(async (storyId: string) => {
    // Get story with engagement counts from stories table
    const { data: storyData } = await supabase
      .from('stories')
      .select('like_count, comment_count')
      .eq('id', storyId)
      .single();

    // Get trending score if available
    let trendingScore = 0;
    try {
      const { data: scoreData } = await supabase.rpc(
        'calculate_story_score',
        { story_id_param: storyId }
      );
      trendingScore = typeof scoreData === 'number' ? scoreData : 0;
    } catch (error) {
      // Function might not exist, ignore
      console.error('Error calculating trending score:', error);
    }

    return {
      storyId,
      likeCount: storyData?.like_count || 0,
      commentCount: storyData?.comment_count || 0,
      trendingScore,
    };
  });

  const engagementData = await Promise.all(storyEngagementPromises);
  const engagementMap = new Map(
    engagementData.map((e) => [e.storyId, e])
  );

  // Create a map of stories for quick lookup
  const storiesMap = new Map(
    (stories as any[]).map((story: any) => [
      story.id,
      {
        ...story,
        creator_name: story.profiles?.full_name || null,
        creator_avatar: story.profiles?.avatar_url || null,
        creator_username: story.profiles?.username || null,
        creator_id: story.profiles?.id || story.user_id,
        like_count: engagementMap.get(story.id)?.likeCount || 0,
        comment_count: engagementMap.get(story.id)?.commentCount || 0,
        trending_score: engagementMap.get(story.id)?.trendingScore || 0,
      },
    ])
  );

  // Create slides from videos (using video thumbnails)
  const slides = videosWithThumbnails.map((story: any): DiscoverSlideRow | null => {
    const storyData = storiesMap.get(story.id);
    if (!storyData) return null;

    return {
      story_id: story.id,
      page_number: 0, // Videos don't have pages, use 0 as placeholder
      image_data: story.video_thumbnail_url, // Use video thumbnail
      slide_title: story.video_description || null,
      narration: story.video_description || story.title, // Use video description or title
      story_title: story.title,
      creator_name: storyData.creator_name,
      creator_avatar: storyData.creator_avatar,
      creator_username: storyData.creator_username,
      creator_id: storyData.creator_id,
      like_count: storyData.like_count || 0,
      view_count: story.video_views || story.view_count || 0,
      comment_count: storyData.comment_count || 0,
      trending_score: storyData.trending_score,
    };
  }).filter((slide): slide is DiscoverSlideRow => slide !== null);

  // Sort slides based on sortBy option
  let sortedSlides = slides;
  switch (sortBy) {
    case 'trending':
      sortedSlides = slides.sort((a, b) => (b.trending_score || 0) - (a.trending_score || 0));
      break;
    case 'popular':
      sortedSlides = slides.sort((a, b) => {
        const scoreA = (a.like_count || 0) + (a.view_count || 0) * 0.1;
        const scoreB = (b.like_count || 0) + (b.view_count || 0) * 0.1;
        return scoreB - scoreA;
      });
      break;
    case 'recent':
    default:
      // Already sorted by story creation date, keep that order
      break;
  }

  // Apply pagination
  return sortedSlides.slice(offset, offset + limit);
}
