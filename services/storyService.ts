import { createClient } from '../lib/supabase/client';
import type { Story, StoryPage } from '../types';
import { uploadAudio, uploadImage, deleteAudio } from '../lib/supabase/storage';
import { saveAudio, getAudio } from './storageService';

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

  // Upload audio if present
  if (story.audioId) {
    try {
      const audioBlob = await getAudio(story.audioId);
      if (audioBlob) {
        const audioFile = new File([audioBlob], 'audio.mp3', { type: audioBlob.type });
        await uploadAudio(audioFile, storyId, userId);
      }
    } catch (error) {
      console.error('Error uploading audio:', error);
      // Continue without audio
    }
  }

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

  // Upload images if present
  for (const page of story.pages) {
    if (page.imageData && !page.imageData.startsWith('http')) {
      try {
        const pageId = pagesData[story.pages.indexOf(page)]?.id || `page-${page.pageNumber}`;
        const imageUrl = await uploadImage(page.imageData, storyId, pageId, userId);
        // Update page with image URL
        await supabase
          .from('story_pages')
          .update({ image_data: imageUrl })
          .eq('story_id', storyId)
          .eq('page_number', page.pageNumber || story.pages.indexOf(page) + 1);
      } catch (error) {
        console.error('Error uploading image:', error);
        // Continue without image
      }
    }
  }

  return storyId;
}

/**
 * Get all stories for the current user
 */
export async function getUserStories(): Promise<Story[]> {
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('User not authenticated');
  }

  const { data: stories, error } = await supabase
    .from('stories')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch stories: ${error.message}`);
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

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('User not authenticated');
  }

  const { data: story, error } = await supabase
    .from('stories')
    .select('*')
    .eq('id', storyId)
    .eq('user_id', user.id)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Story not found
    }
    throw new Error(`Failed to fetch story: ${error.message}`);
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
  } as Story;
}

/**
 * Update a story
 */
export async function updateStory(
  storyId: string,
  updates: Partial<Story>
): Promise<void> {
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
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

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('User not authenticated');
  }

  // Delete audio from storage
  try {
    await deleteAudio(storyId, user.id);
  } catch (error) {
    console.error('Error deleting audio:', error);
  }

  // Delete story (cascade will delete pages)
  const { error } = await supabase
    .from('stories')
    .delete()
    .eq('id', storyId)
    .eq('user_id', user.id);

  if (error) {
    throw new Error(`Failed to delete story: ${error.message}`);
  }
}

