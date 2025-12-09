'use client';

import { createClient } from '../../client';
import { getClientUser } from '../../auth/client';
import { convertStoryRowToStory } from '../../shared/converters';
import type { Story } from '@/types';

/**
 * Client-side story service (read-only)
 * 
 * This service provides client-side read operations for stories.
 * All mutation operations must use server actions from @/app/actions/stories.
 * All operations use the browser Supabase client.
 */

/**
 * Get all stories for the current user
 */
export async function getUserStories(): Promise<Story[]> {
  const supabase = createClient();

  const { user, error: authError } = await getClientUser();
  if (authError || !user) {
    throw new Error('User not authenticated');
  }

  const { data: stories, error: storiesError } = await supabase
    .from('stories')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (storiesError) {
    throw new Error(`Failed to fetch stories: ${storiesError.message}`);
  }

  if (!stories || stories.length === 0) {
    return [];
  }

  // Fetch pages for each story
  const storiesWithPages = await Promise.all(
    stories.map(async (story) => {
      const { data: pages, error: pagesError } = await supabase
        .from('story_pages')
        .select('*')
        .eq('story_id', story.id)
        .order('page_number', { ascending: true });

      if (pagesError) {
        console.error('Error fetching pages:', pagesError);
        return null;
      }

      return convertStoryRowToStory(story, pages || []);
    })
  );

  return storiesWithPages.filter((story): story is Story => story !== null);
}

/**
 * Get a single story by ID
 */
export async function getStoryById(storyId: string): Promise<Story | null> {
  const supabase = createClient();

  const { user, error: authError } = await getClientUser();
  if (authError || !user) {
    throw new Error('User not authenticated');
  }

  const { data: story, error: storyError } = await supabase
    .from('stories')
    .select('*')
    .eq('id', storyId)
    .eq('user_id', user.id)
    .single();

  if (storyError) {
    if (storyError.code === 'PGRST116') {
      return null; // Story not found
    }
    throw new Error(`Failed to fetch story: ${storyError.message}`);
  }

  if (!story) {
    return null;
  }

  const { data: pages, error: pagesError } = await supabase
    .from('story_pages')
    .select('*')
    .eq('story_id', storyId)
    .order('page_number', { ascending: true });

  if (pagesError) {
    throw new Error(`Failed to fetch story pages: ${pagesError.message}`);
  }

  return convertStoryRowToStory(story, pages || []);
}


