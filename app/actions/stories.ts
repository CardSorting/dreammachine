'use server';

import { createClient } from '@/lib/supabase/server';
import type { Story } from '@/types';
import { revalidatePath } from 'next/cache';
import { uploadImage } from '@/services/storage/storyStorage';

export async function saveStoryAction(story: Story): Promise<{ id: string | null; error: string | null }> {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { id: null, error: 'User not authenticated' };
  }

  try {
    // Prepare story data
    const storyData = {
      user_id: user.id,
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
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) {
        return { id: null, error: `Failed to update story: ${error.message}` };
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
        return { id: null, error: `Failed to create story: ${error.message}` };
      }

      storyId = data.id;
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
      return { id: null, error: `Failed to save story pages: ${pagesError.message}` };
    }

    // Upload images if present (base64 images that aren't already URLs)
    for (const page of story.pages) {
      if (page.imageData && !page.imageData.startsWith('http')) {
        try {
          const pageId = `page-${page.pageNumber || story.pages.indexOf(page) + 1}`;
          const imageUrl = await uploadImage(page.imageData, storyId, pageId, user.id);
          // Update page with image URL
          await supabase
            .from('story_pages')
            .update({ image_data: imageUrl })
            .eq('story_id', storyId)
            .eq('page_number', page.pageNumber || story.pages.indexOf(page) + 1);
        } catch (error) {
          console.error('Error uploading image:', error);
          // Continue without image - non-critical
        }
      }
    }

    revalidatePath('/stories');
    revalidatePath('/dashboard');

    return { id: storyId, error: null };
  } catch (error: any) {
    return { id: null, error: error.message || 'Failed to save story' };
  }
}

export async function deleteStoryAction(storyId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { error: 'User not authenticated' };
  }

  try {
    const { error } = await supabase
      .from('stories')
      .delete()
      .eq('id', storyId)
      .eq('user_id', user.id);

    if (error) {
      return { error: `Failed to delete story: ${error.message}` };
    }

    revalidatePath('/stories');
    revalidatePath('/dashboard');

    return { error: null };
  } catch (error: any) {
    return { error: error.message || 'Failed to delete story' };
  }
}

export async function getStoryAction(storyId: string): Promise<{ story: Story | null; error: string | null }> {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { story: null, error: 'User not authenticated' };
  }

  try {
    const { data: story, error } = await supabase
      .from('stories')
      .select('*')
      .eq('id', storyId)
      .eq('user_id', user.id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return { story: null, error: null }; // Story not found
      }
      return { story: null, error: `Failed to fetch story: ${error.message}` };
    }

    const { data: pages, error: pagesError } = await supabase
      .from('story_pages')
      .select('*')
      .eq('story_id', storyId)
      .order('page_number', { ascending: true });

    if (pagesError) {
      return { story: null, error: `Failed to fetch story pages: ${pagesError.message}` };
    }

    const storyPages = (pages || []).map((page) => ({
      pageNumber: page.page_number,
      slideTitle: page.slide_title || undefined,
      narration: page.narration,
      imagePrompt: page.image_prompt,
      imageData: page.image_data || undefined,
      startTime: page.start_time || undefined,
    }));

    return {
      story: {
        id: story.id,
        title: story.title,
        pages: storyPages,
        styleId: story.style_id || undefined,
        audioId: story.audio_id || undefined,
      } as Story,
      error: null,
    };
  } catch (error: any) {
    return { story: null, error: error.message || 'Failed to fetch story' };
  }
}

