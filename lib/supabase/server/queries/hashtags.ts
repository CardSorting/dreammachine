/**
 * Hashtag queries
 * 
 * This module provides query builders for hashtag-related operations.
 */

import { createClient } from '../../server';
import { DatabaseError, handleDatabaseError } from '../../errors';
import type { FeedStory } from './feed';

/**
 * Get stories by hashtag
 * 
 * @param hashtagName - Hashtag name (without #)
 * @param options - Query options
 * @returns Array of stories with the hashtag
 * @throws {DatabaseError} If query fails
 */
export async function getStoriesByHashtag(
  hashtagName: string,
  options: { limit?: number; offset?: number } = {}
): Promise<FeedStory[]> {
  const supabase = await createClient();

  const {
    limit = 20,
    offset = 0,
  } = options;

  // Normalize hashtag name (lowercase, no #)
  const normalizedName = hashtagName.toLowerCase().replace(/^#+/, '');

  // Get hashtag ID
  const { data: hashtag, error: hashtagError } = await supabase
    .from('hashtags')
    .select('id')
    .eq('name', normalizedName)
    .single();

  if (hashtagError || !hashtag) {
    return []; // Hashtag doesn't exist
  }

  // Get stories with this hashtag
  const { data: storyHashtags, error: storyHashtagsError } = await supabase
    .from('story_hashtags')
    .select('story_id')
    .eq('hashtag_id', hashtag.id);

  if (storyHashtagsError) {
    throw handleDatabaseError(storyHashtagsError);
  }

  if (!storyHashtags || storyHashtags.length === 0) {
    return [];
  }

  const storyIds = storyHashtags.map((sh) => sh.story_id);

  // Get stories
  const { data: stories, error: storiesError } = await supabase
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
    .in('id', storyIds)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (storiesError) {
    throw handleDatabaseError(storiesError);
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
 * Get hashtag info
 * 
 * @param hashtagName - Hashtag name (without #)
 * @returns Hashtag info or null if not found
 */
export async function getHashtagInfo(
  hashtagName: string
): Promise<{ name: string; usageCount: number } | null> {
  const supabase = await createClient();

  const normalizedName = hashtagName.toLowerCase().replace(/^#+/, '');

  const { data, error } = await supabase
    .from('hashtags')
    .select('name, usage_count')
    .eq('name', normalizedName)
    .single();

  if (error || !data) {
    return null;
  }

  return {
    name: data.name,
    usageCount: data.usage_count,
  };
}
