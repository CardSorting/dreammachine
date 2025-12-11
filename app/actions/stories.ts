'use server';

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import * as storyService from '@/lib/supabase/server/services/storyService';
import type { Story } from '@/types';
import { revalidatePath } from 'next/cache';

export async function saveStoryAction(story: Story): Promise<{ id: string | null; error: string | null }> {
  try {
    const userId = await requireServerUserId();

    let storyId: string;

    if (story.id) {
      // Update existing story
      try {
        await storyService.updateStory(story.id, {
          title: story.title,
          styleId: story.styleId,
          audioId: story.audioId,
        });
        storyId = story.id;
      } catch (error) {
        return { id: null, error: getErrorMessage(error) };
      }
    } else {
      // Create new story (videos don't have pages)
      try {
        storyId = await storyService.createStory({
          title: story.title,
          styleId: story.styleId,
          audioId: story.audioId,
          pages: [], // Videos don't have pages
        });
      } catch (error) {
        return { id: null, error: getErrorMessage(error) };
      }
    }

    revalidatePath('/dashboard');

    return { id: storyId, error: null };
  } catch (error: unknown) {
    return { id: null, error: getErrorMessage(error) };
  }
}

export async function deleteStoryAction(storyId: string): Promise<{ error: string | null }> {
  try {
    await storyService.deleteStory(storyId);
    revalidatePath('/dashboard');
    return { error: null };
  } catch (error: unknown) {
    return { error: getErrorMessage(error) };
  }
}

export async function getStoryAction(storyId: string, allowPublic: boolean = false): Promise<{ story: Story | null; error: string | null }> {
  try {
    const story = await storyService.getStoryById(storyId, allowPublic);
    return { story, error: null };
  } catch (error: unknown) {
    return { story: null, error: getErrorMessage(error) };
  }
}

export async function getUserStoriesAction(): Promise<{ stories: Story[]; error: string | null }> {
  try {
    const stories = await storyService.getUserStories();
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

export async function getPublicStoriesAction(limit: number = 20, offset: number = 0): Promise<{ stories: Story[]; error: string | null }> {
  try {
    const stories = await storyService.getPublicStories({ limit, offset });
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}

export async function toggleStoryVisibilityAction(storyId: string, isPublic: boolean): Promise<{ error: string | null }> {
  try {
    await storyService.toggleStoryVisibility(storyId, isPublic);
    revalidatePath('/dashboard');
    revalidatePath('/discover');
    return { error: null };
  } catch (error: unknown) {
    return { error: getErrorMessage(error) };
  }
}

export async function incrementStoryViewsAction(storyId: string): Promise<{ error: string | null }> {
  try {
    await storyService.incrementStoryViews(storyId);
    return { error: null };
  } catch (error: unknown) {
    return { error: getErrorMessage(error) };
  }
}

export async function duplicateStoryAction(storyId: string): Promise<{ id: string | null; error: string | null }> {
  try {
    const userId = await requireServerUserId();
    
    // Get the original story
    const originalStory = await storyService.getStoryById(storyId);
    if (!originalStory) {
      return { id: null, error: 'Story not found' };
    }

    // Create a new story with "Copy" appended to the title
    // Videos don't have pages, so duplicate is simplified
    const newTitle = `${originalStory.title} (Copy)`;
    const newStoryId = await storyService.createStory({
      title: newTitle,
      styleId: originalStory.styleId,
      audioId: originalStory.audioId,
      pages: [], // Videos don't have pages
    });

    revalidatePath('/dashboard');

    return { id: newStoryId, error: null };
  } catch (error: unknown) {
    return { id: null, error: getErrorMessage(error) };
  }
}

