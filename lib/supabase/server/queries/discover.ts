/**
 * Discovery queries for individual slides
 * 
 * This module provides queries to fetch individual slides from public stories
 * for the Instagram-style discovery feature.
 */

import { createClient } from '../../server';
import { DatabaseError, handleDatabaseError } from '../../errors';
import type { Database } from '../../types';

type StoryPageRow = Database['public']['Tables']['story_pages']['Row'];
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

  // Get all pages for these stories
  const { data: pages, error: pagesError } = await supabase
    .from('story_pages')
    .select('*')
    .in('story_id', storyIds)
    .not('image_data', 'is', null) // Only slides with images
    .order('page_number', { ascending: true });

  if (pagesError) {
    throw handleDatabaseError(pagesError);
  }

  if (!pages || pages.length === 0) {
    return [];
  }

  // Get engagement stats for stories
  const storyEngagementPromises = storyIds.map(async (storyId: string) => {
    const [likesResult, commentsResult] = await Promise.all([
      supabase
        .from('story_likes')
        .select('id', { count: 'exact', head: true })
        .eq('story_id', storyId),
      supabase
        .from('story_comments')
        .select('id', { count: 'exact', head: true })
        .eq('story_id', storyId),
    ]);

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
      likeCount: likesResult.count || 0,
      commentCount: commentsResult.count || 0,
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

  // Flatten pages into slides with story metadata
  const slides = (pages as StoryPageRow[]).map((page): DiscoverSlideRow | null => {
    const story = storiesMap.get(page.story_id);
    if (!story) return null;

    return {
      story_id: page.story_id,
      page_number: page.page_number,
      image_data: page.image_data,
      slide_title: page.slide_title,
      narration: page.narration,
      story_title: story.title,
      creator_name: story.creator_name,
      creator_avatar: story.creator_avatar,
      creator_username: story.creator_username,
      creator_id: story.creator_id,
      like_count: story.like_count || 0,
      view_count: story.view_count || 0,
      comment_count: story.comment_count || 0,
      trending_score: story.trending_score,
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
