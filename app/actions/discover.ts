'use server';

import { getErrorMessage } from '@/lib/supabase/errors';
import * as discoverQueries from '@/lib/supabase/server/queries/discover';
import type { DiscoverSlide } from '@/types';

export interface DiscoverOptions {
  limit?: number;
  offset?: number;
  sortBy?: 'trending' | 'recent' | 'popular';
}

/**
 * Get discoverable slides for the discovery grid
 * 
 * @param options - Discovery options
 * @returns Array of discoverable slides with error status
 */
export async function getDiscoverSlidesAction(
  options: DiscoverOptions = {}
): Promise<{ slides: DiscoverSlide[]; error: string | null }> {
  try {
    const slideRows = await discoverQueries.getDiscoverSlides(options);

    // Convert database rows to application types
    const slides: DiscoverSlide[] = slideRows.map((row) => ({
      storyId: row.story_id,
      pageIndex: row.page_number - 1, // Convert to 0-based index
      imageData: row.image_data || '',
      slideTitle: row.slide_title || undefined,
      narration: row.narration,
      storyTitle: row.story_title,
      creatorName: row.creator_name || undefined,
      creatorAvatar: row.creator_avatar || undefined,
      creatorId: row.creator_id || undefined,
      likeCount: row.like_count,
      viewCount: row.view_count,
      commentCount: row.comment_count,
      trendingScore: row.trending_score,
    }));

    return { slides, error: null };
  } catch (error: unknown) {
    return { slides: [], error: getErrorMessage(error) };
  }
}
