'use server';

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import * as storyService from '@/lib/supabase/server/services/storyService';
import { uploadAudio, uploadAudioFromBlob } from '@/services/storage/storyStorage';
import type { Story } from '@/types';
import { revalidatePath } from 'next/cache';

/**
 * Check if audioId is a URL (Supabase Storage) or IndexedDB key
 */
function isAudioUrl(audioId: string | undefined): boolean {
  if (!audioId) return false;
  return audioId.startsWith('http://') || audioId.startsWith('https://');
}

export async function saveStoryAction(story: Story): Promise<{ id: string | null; error: string | null }> {
  try {
    const userId = await requireServerUserId();
    console.log('[saveStoryAction] Saving story for user:', userId, 'story:', { 
      id: story.id, 
      title: story.title,
      hasAudioId: !!story.audioId,
      isPublic: story.isPublic 
    });

    let storyId: string;
    let finalAudioId = story.audioId;

    // If audioId exists and is not a URL, it's an IndexedDB key
    // The client should upload it to Supabase Storage before calling this action
    // For now, we'll save it as-is and the client can update it later
    // This maintains backward compatibility

    if (story.id) {
      // Update existing story
      try {
        await storyService.updateStory(story.id, {
          title: story.title,
          styleId: story.styleId,
          audioId: finalAudioId,
        });
        storyId = story.id;
      } catch (error) {
        return { id: null, error: getErrorMessage(error) };
      }
    } else {
      // Create new story (videos don't have pages)
      // Ensure isPublic is explicitly set to false for drafts
      try {
        console.log('[saveStoryAction] Creating new story:', {
          title: story.title,
          styleId: story.styleId,
          hasAudioId: !!finalAudioId,
        });
        storyId = await storyService.createStory({
          title: story.title,
          styleId: story.styleId,
          audioId: finalAudioId,
          pages: [], // Videos don't have pages
          // isPublic defaults to false via convertStoryToInsert if undefined
        });
        console.log('[saveStoryAction] Story created successfully:', storyId);
      } catch (error) {
        console.error('[saveStoryAction] Error creating story:', error);
        return { id: null, error: getErrorMessage(error) };
      }
    }

    revalidatePath('/feed');

    console.log('[saveStoryAction] Story saved successfully:', storyId);
    return { id: storyId, error: null };
  } catch (error: unknown) {
    console.error('[saveStoryAction] Unexpected error:', error);
    return { id: null, error: getErrorMessage(error) };
  }
}

export async function deleteStoryAction(storyId: string): Promise<{ error: string | null }> {
  try {
    await storyService.deleteStory(storyId);
    revalidatePath('/feed');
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

export async function getUserDraftsAction(): Promise<{ stories: Story[]; error: string | null }> {
  try {
    const stories = await storyService.getDraftStories();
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
    revalidatePath('/feed');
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

    revalidatePath('/feed');

    return { id: newStoryId, error: null };
  } catch (error: unknown) {
    return { id: null, error: getErrorMessage(error) };
  }
}

/**
 * Upload audio file to Supabase Storage
 * 
 * @param formData - FormData containing the audio file
 * @param storyId - Story ID to associate the audio with
 * @returns Audio URL or error
 */
export async function uploadAudioAction(
  formData: FormData,
  storyId: string
): Promise<{ audioUrl: string | null; error: string | null }> {
  try {
    const userId = await requireServerUserId();
    const file = formData.get('audio') as File;

    if (!file) {
      return { audioUrl: null, error: 'No audio file provided' };
    }

    if (!storyId) {
      return { audioUrl: null, error: 'Story ID is required' };
    }

    const audioUrl = await uploadAudio(file, storyId, userId, {
      upsert: true, // Allow overwriting existing audio
    });

    return { audioUrl, error: null };
  } catch (error: unknown) {
    return { audioUrl: null, error: getErrorMessage(error) };
  }
}

/**
 * Upload audio blob to Supabase Storage
 * Useful when you have a Blob instead of a File
 * 
 * @param blobBase64 - Base64 encoded audio blob
 * @param storyId - Story ID to associate the audio with
 * @param contentType - MIME type of the audio (default: 'audio/mpeg')
 * @param fileExtension - File extension (default: 'mp3')
 * @returns Audio URL or error
 */
export async function uploadAudioBlobAction(
  blobBase64: string,
  storyId: string,
  contentType: string = 'audio/mpeg',
  fileExtension: string = 'mp3'
): Promise<{ audioUrl: string | null; error: string | null }> {
  try {
    const userId = await requireServerUserId();

    if (!blobBase64 || !storyId) {
      return { audioUrl: null, error: 'Blob data and Story ID are required' };
    }

    // Convert base64 to Blob
    const base64Data = blobBase64.replace(/^data:audio\/\w+;base64,/, '');
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: contentType });

    const audioUrl = await uploadAudioFromBlob(blob, storyId, userId, {
      upsert: true,
      contentType,
      fileExtension,
    });

    // Update the story with the audio URL
    await storyService.updateStory(storyId, {
      audioId: audioUrl,
    });

    return { audioUrl, error: null };
  } catch (error: unknown) {
    return { audioUrl: null, error: getErrorMessage(error) };
  }
}


