/**
 * Discover Queries
 * 
 * Database queries for discovery/discover page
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

export interface DiscoverOptions {
  limit?: number;
  offset?: number;
  sortBy?: 'trending' | 'recent' | 'popular';
}

/**
 * Get discoverable slides
 */
export async function getDiscoverSlides(
  options: DiscoverOptions = {}
): Promise<DiscoverSlideRow[]> {
  const { limit = 50, offset = 0, sortBy = 'trending' } = options;

  let orderBy = 'trending_score DESC';
  if (sortBy === 'recent') {
    orderBy = 'sp.created_at DESC';
  } else if (sortBy === 'popular') {
    orderBy = '(COALESCE(sp.like_count, 0) + COALESCE(sp.view_count, 0)) DESC';
  }

  const slides = await execute<DiscoverSlideRow>(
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
      p.user_id as creator_id,
      COALESCE(l.like_count, 0) as like_count,
      COALESCE(v.view_count, 0) as view_count,
      COALESCE(c.comment_count, 0) as comment_count,
      COALESCE(
        (COALESCE(l.like_count, 0) * 2 + 
         COALESCE(v.view_count, 0) + 
         COALESCE(c.comment_count, 0) * 3) / 
        GREATEST(EXTRACT(EPOCH FROM (NOW() - sp.created_at)) / 3600, 1),
        0
      ) as trending_score
    FROM story_pages sp
    INNER JOIN stories s ON s.id = sp.story_id
    INNER JOIN profiles p ON p.user_id = s.user_id
    LEFT JOIN (
      SELECT story_id, COUNT(*) as like_count
      FROM story_likes
      GROUP BY story_id
    ) l ON l.story_id = s.id
    LEFT JOIN (
      SELECT story_id, COUNT(*) as view_count
      FROM story_views
      GROUP BY story_id
    ) v ON v.story_id = s.id
    LEFT JOIN (
      SELECT story_id, COUNT(*) as comment_count
      FROM story_comments
      GROUP BY story_id
    ) c ON c.story_id = s.id
    WHERE s.is_public = true
      AND sp.image_data IS NOT NULL
    ORDER BY ${orderBy}
    LIMIT $1 OFFSET $2
    `,
    [limit, offset]
  );

  return slides;
}

