/**
 * Save story with automatic audio upload from IndexedDB to Supabase
 * This is a client-side utility that handles the complete flow
 */

import { saveStoryAction } from '@/app/actions/stories';
import { uploadAudioFromIndexedDBToSupabase, isAudioUrl } from './audioUploadUtils';
import type { Story } from '@/types';

/**
 * Save story, automatically uploading audio from IndexedDB to Supabase if needed
 * 
 * @param story - Story to save
 * @param mimeType - MIME type of audio (if audioId is an IndexedDB key)
 * @returns Story ID or error
 */
export async function saveStoryWithAudio(
  story: Story,
  mimeType: string = 'audio/mpeg'
): Promise<{ id: string | null; error: string | null }> {
  let finalStory = { ...story };

  // If audioId exists and is not a URL, upload it to Supabase first
  if (story.audioId && !isAudioUrl(story.audioId)) {
    // Create a temporary story ID if it doesn't exist
    // We'll need to create the story first, then update it with the audio URL
    if (!story.id) {
      // Create story first without audio
      const createResult = await saveStoryAction({
        ...story,
        audioId: undefined,
      });

      if (createResult.error || !createResult.id) {
        return createResult;
      }

      finalStory.id = createResult.id;
    }

    // Upload audio from IndexedDB to Supabase
    const audioUrl = await uploadAudioFromIndexedDBToSupabase(
      story.audioId,
      finalStory.id!,
      mimeType
    );

    if (audioUrl) {
      finalStory.audioId = audioUrl;
    } else {
      // If upload fails, continue without audio URL
      // The IndexedDB key will be saved, but it won't work across devices
      console.warn('Failed to upload audio to Supabase, saving with IndexedDB key');
    }

    // Update story with audio URL
    if (finalStory.id) {
      return saveStoryAction(finalStory);
    }
  }

  // If audioId is already a URL or doesn't exist, save normally
  return saveStoryAction(finalStory);
}

