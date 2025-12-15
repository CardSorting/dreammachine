/**
 * Hashtag queries for NeonDB
 */

import { select, selectOne, execute } from '../query-builder';
import type { Hashtag, StoryHashtag } from '../types';

/**
 * Get hashtag by name
 */
export async function getHashtagByName(name: string): Promise<Hashtag | null> {
  return selectOne<Hashtag>('hashtags', ['*'], { name });
}

/**
 * Create a hashtag
 */
export async function createHashtag(name: string): Promise<Hashtag> {
  const existing = await getHashtagByName(name);
  if (existing) {
    return existing;
  }

  const result = await execute<Hashtag>(
    `
    INSERT INTO hashtags (name, usage_count)
    VALUES ($1, 1)
    ON CONFLICT (name) DO UPDATE SET usage_count = hashtags.usage_count + 1
    RETURNING *
    `,
    [name]
  );
  return result[0];
}

/**
 * Add hashtag to story
 */
export async function addHashtagToStory(storyId: string, hashtagName: string): Promise<void> {
  // Get or create hashtag
  const hashtag = await createHashtag(hashtagName);

  // Check if already linked
  const existing = await selectOne<StoryHashtag>('story_hashtags', ['*'], {
    story_id: storyId,
    hashtag_id: hashtag.id,
  });

  if (!existing) {
    await execute(
      'INSERT INTO story_hashtags (story_id, hashtag_id) VALUES ($1, $2)',
      [storyId, hashtag.id]
    );
  }
}

/**
 * Get hashtags for a story
 */
export async function getStoryHashtags(storyId: string): Promise<string[]> {
  const result = await execute<{ name: string }>(
    `
    SELECT h.name
    FROM story_hashtags sh
    JOIN hashtags h ON h.id = sh.hashtag_id
    WHERE sh.story_id = $1
    `,
    [storyId]
  );
  return result.map((r) => r.name);
}

/**
 * Search hashtags
 */
export async function searchHashtags(query: string, limit: number = 20) {
  return execute<{ name: string; usage_count: number }>(
    `
    SELECT name, usage_count
    FROM hashtags
    WHERE name ILIKE $1
    ORDER BY usage_count DESC
    LIMIT $2
    `,
    [`%${query}%`, limit]
  );
}

/**
 * Get trending hashtags
 */
export async function getTrendingHashtags(limit: number = 20) {
  return execute<{ name: string; usage_count: number }>(
    `
    SELECT name, usage_count
    FROM hashtags
    ORDER BY usage_count DESC
    LIMIT $1
    `,
    [limit]
  );
}

/**
 * Get stories by hashtag
 */
export async function getStoriesByHashtag(hashtagName: string, options?: { limit?: number; offset?: number }) {
  return execute(
    `
    SELECT 
      s.*,
      p.id as creator_id,
      p.username as creator_username,
      p.full_name as creator_name,
      p.avatar_url as creator_avatar
    FROM stories s
    JOIN story_hashtags sh ON sh.story_id = s.id
    JOIN hashtags h ON h.id = sh.hashtag_id
    JOIN profiles p ON p.id = s.user_id
    WHERE h.name = $1 AND s.is_public = true
    ORDER BY s.created_at DESC
    LIMIT $2 OFFSET $3
    `,
    [hashtagName, options?.limit || 20, options?.offset || 0]
  );
}

/**
 * Get hashtag info
 */
export async function getHashtagInfo(hashtagName: string): Promise<{ name: string; usageCount: number } | null> {
  const hashtag = await getHashtagByName(hashtagName);
  if (!hashtag) {
    return null;
  }
  return {
    name: hashtag.name,
    usageCount: hashtag.usage_count,
  };
}
