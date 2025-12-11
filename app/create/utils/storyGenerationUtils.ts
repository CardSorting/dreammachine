/**
 * Utility functions for story generation
 * Consolidates duplicate code following DRY principles
 */

import { saveAudio } from '@/services/storageService';
import { Story } from '@/types';

/**
 * Generate a unique audio ID
 */
export function generateAudioId(): string {
  return `audio-${Date.now()}`;
}

/**
 * Save audio file if present in input
 * Returns the audio ID if saved, undefined otherwise
 */
export async function saveAudioIfPresent(
  type: 'text' | 'audio',
  file?: File
): Promise<string | undefined> {
  if (type === 'audio' && file) {
    const audioId = generateAudioId();
    await saveAudio(audioId, file);
    return audioId;
  }
  return undefined;
}

/**
 * Attach metadata to a generated story
 */
export function attachStoryMetadata(
  story: Story,
  audioId?: string,
  styleId?: string
): Story {
  if (audioId) {
    story.audioId = audioId;
  }
  if (styleId) {
    story.styleId = styleId;
  }
  return story;
}
