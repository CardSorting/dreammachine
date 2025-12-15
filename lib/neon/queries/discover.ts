/**
 * Discover queries for NeonDB
 */

import { execute } from '../query-builder';

export interface DiscoverSlideRow {
  story_id: string;
  page_number: number;
  image_data: string | null;
  slide_title: string | null;
  narration: string;
  story_title: string;
  creator_name: string | null;
  creator_avatar: string | null;
  creator_id: string | null;
  like_count: number;
  view_count: number;
  comment_count: number;
  trending_score: number;
}

/**
 * Get discoverable slides
 */
export async function getDiscoverSlides(options?: {
  limit?: number;
  offset?: number;
  sortBy?: 'trending' | 'recent' | 'popular';
}): Promise<DiscoverSlideRow[]> {
  const limit = options?.limit || 20;
  const offset = options?.offset || 0;
  const sortBy = options?.sortBy || 'trending';

  let orderBy = 'sp.created_at DESC';
  if (sortBy === 'trending') {
    orderBy = 'trending_score DESC, sp.created_at DESC';
  } else if (sortBy === 'popular') {
    orderBy = 's.like_count DESC, s.view_count DESC';
  }

  return execute<DiscoverSlideRow>(
    `
    SELECT 
      sp.story_id,
      sp.page_number,
      sp.image_data,
      sp.slide_title,
      sp.narration,
      s.title as story_title,
      p.full_name as creator_name,
      p.avatar_url as creator_avatar,
      p.id as creator_id,
      s.like_count,
      s.view_count,
      s.comment_count,
      COALESCE(
        (s.like_count * 2 + s.view_count + s.comment_count * 3) / 
        GREATEST(EXTRACT(EPOCH FROM (NOW() - s.created_at)) / 3600, 1),
        0
      ) as trending_score
    FROM story_pages sp
    JOIN stories s ON s.id = sp.story_id
    JOIN profiles p ON p.id = s.user_id
    WHERE s.is_public = true AND sp.image_data IS NOT NULL
    ORDER BY ${orderBy}
    LIMIT $1 OFFSET $2
    `,
    [limit, offset]
  );
}
