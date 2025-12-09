'use client';

import { createClient } from '../../client';
import { getClientUser } from '../../auth/client';
import type { Story, StoryPage } from '@/types';

/**
 * Client-side story service
 * 
 * This service provides client-side operations for managing stories.
 * All operations use the browser Supabase client.
 */

/**
 * Save a story to Supabase database and storage
 */
export async function saveStory(story: Story, userId: string): Promise<string> {
  const supabase = createClient();

  // Prepare story data
  const storyData = {
    user_id: userId,
    title: story.title,
    style_id: story.styleId || null,
    audio_id: story.audioId || null,
  };

  let storyId: string;

  if (story.id) {
    // Update existing story
    const { data, error } = await supabase
      .from('stories')
      .update(storyData)
      .eq('id', story.id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update story: ${error.message}`);
    }

    storyId = story.id;

    // Delete existing pages
    await supabase
      .from('story_pages')
      .delete()
      .eq('story_id', storyId);
  } else {
    // Create new story
    const { data, error } = await supabase
      .from('stories')
      .insert(storyData)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create story: ${error.message}`);
    }

    storyId = data.id;
  }

  // Note: Audio upload should be handled via server actions
  // Storage uploads require server-side Supabase client

  // Insert story pages
  const pagesData = story.pages.map((page, index) => ({
    story_id: storyId,
    page_number: page.pageNumber || index + 1,
    slide_title: page.slideTitle || null,
    narration: page.narration,
    image_prompt: page.imagePrompt,
    image_data: page.imageData || null,
    start_time: page.startTime || null,
  }));

  const { error: pagesError } = await supabase
    .from('story_pages')
    .insert(pagesData);

  if (pagesError) {
    throw new Error(`Failed to save story pages: ${pagesError.message}`);
  }

  // Note: Image upload should be handled via server actions
  // Storage uploads require server-side Supabase client
  // Images are stored as base64 in image_data field for now

  return storyId;
}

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

      const storyPages: StoryPage[] = (pages || []).map((page) => ({
        pageNumber: page.page_number,
        slideTitle: page.slide_title || undefined,
        narration: page.narration,
        imagePrompt: page.image_prompt,
        imageData: page.image_data || undefined,
        startTime: page.start_time || undefined,
      }));

      return {
        id: story.id,
        title: story.title,
        pages: storyPages,
        styleId: story.style_id || undefined,
        audioId: story.audio_id || undefined,
      } as Story;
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

  const storyPages: StoryPage[] = (pages || []).map((page) => ({
    pageNumber: page.page_number,
    slideTitle: page.slide_title || undefined,
    narration: page.narration,
    imagePrompt: page.image_prompt,
    imageData: page.image_data || undefined,
    startTime: page.start_time || undefined,
  }));

  return {
    id: story.id,
    title: story.title,
    pages: storyPages,
    styleId: story.style_id || undefined,
    audioId: story.audio_id || undefined,
  };
}

/**
 * Update a story
 */
export async function updateStory(
  storyId: string,
  updates: Partial<Story>
): Promise<void> {
  const supabase = createClient();

  const { user, error: authError } = await getClientUser();
  if (authError || !user) {
    throw new Error('User not authenticated');
  }

  const storyUpdates: any = {};
  if (updates.title !== undefined) storyUpdates.title = updates.title;
  if (updates.styleId !== undefined) storyUpdates.style_id = updates.styleId;
  if (updates.audioId !== undefined) storyUpdates.audio_id = updates.audioId;

  if (Object.keys(storyUpdates).length > 0) {
    const { error } = await supabase
      .from('stories')
      .update(storyUpdates)
      .eq('id', storyId)
      .eq('user_id', user.id);

    if (error) {
      throw new Error(`Failed to update story: ${error.message}`);
    }
  }

  // If pages are updated, save them
  if (updates.pages) {
    // Delete existing pages
    await supabase
      .from('story_pages')
      .delete()
      .eq('story_id', storyId);

    // Insert new pages
    const pagesData = updates.pages.map((page, index) => ({
      story_id: storyId,
      page_number: page.pageNumber || index + 1,
      slide_title: page.slideTitle || null,
      narration: page.narration,
      image_prompt: page.imagePrompt,
      image_data: page.imageData || null,
      start_time: page.startTime || null,
    }));

    const { error: pagesError } = await supabase
      .from('story_pages')
      .insert(pagesData);

    if (pagesError) {
      throw new Error(`Failed to update story pages: ${pagesError.message}`);
    }
  }
}

/**
 * Delete a story
 */
export async function deleteStory(storyId: string): Promise<void> {
  const supabase = createClient();

  const { user, error: authError } = await getClientUser();
  if (authError || !user) {
    throw new Error('User not authenticated');
  }

  // Note: Audio deletion should be handled via server actions
  // Storage operations require server-side Supabase client

  // Delete story (cascade will delete pages)
  const { error: deleteError } = await supabase
    .from('stories')
    .delete()
    .eq('id', storyId)
    .eq('user_id', user.id);

  if (deleteError) {
    throw new Error(`Failed to delete story: ${deleteError.message}`);
  }
}

