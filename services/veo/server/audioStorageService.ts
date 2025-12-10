'use server';

/**
 * Server-side audio storage service
 * Handles retrieving audio blobs from storage
 */

import { getAudioUrl } from '@/services/storage/storyStorage';

/**
 * Download audio blob from URL
 */
async function downloadAudioFromUrl(audioUrl: string): Promise<Blob> {
  const response = await fetch(audioUrl);
  if (!response.ok) {
    throw new Error(`Failed to download audio: ${response.statusText}`);
  }
  return response.blob();
}

/**
 * Get audio blob from storage using audioId
 * @param audioId - Audio ID (currently uses storyId to get audio URL)
 * @param userId - User ID
 * @param storyId - Story ID
 * @returns Audio blob
 */
export async function getAudioBlobFromStorage(
  audioId: string,
  userId: string,
  storyId: string
): Promise<Blob> {
  const audioUrl = await getAudioUrl(userId, storyId);
  if (!audioUrl) {
    throw new Error(`Audio not found for story ${storyId}`);
  }
  return downloadAudioFromUrl(audioUrl);
}

/**
 * Get audio blob from audioId (server-side)
 * @param audioId - Audio ID
 * @param userId - User ID
 * @param storyId - Story ID
 * @returns Audio blob
 */
export async function getAudioBlobFromId(
  audioId: string,
  userId: string,
  storyId: string
): Promise<Blob> {
  return getAudioBlobFromStorage(audioId, userId, storyId);
}
