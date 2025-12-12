/**
 * Audio upload utilities
 * Handles uploading audio from IndexedDB to Supabase Storage
 */

import { getAudio } from '@/services/storageService';
import { uploadAudioBlobAction } from '@/app/actions/stories';

/**
 * Convert Blob to base64 string
 */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Upload audio from IndexedDB to Supabase Storage
 * 
 * @param audioId - IndexedDB key for the audio
 * @param storyId - Story ID to associate the audio with
 * @param mimeType - MIME type of the audio (default: 'audio/mpeg')
 * @returns Supabase Storage URL or null if upload fails
 */
export async function uploadAudioFromIndexedDBToSupabase(
  audioId: string,
  storyId: string,
  mimeType: string = 'audio/mpeg'
): Promise<string | null> {
  try {
    // Get audio blob from IndexedDB
    const blob = await getAudio(audioId);
    if (!blob) {
      console.error('Audio not found in IndexedDB:', audioId);
      return null;
    }

    // Determine file extension from MIME type
    const extensionMap: Record<string, string> = {
      'audio/mpeg': 'mp3',
      'audio/mp3': 'mp3',
      'audio/wav': 'wav',
      'audio/ogg': 'ogg',
      'audio/webm': 'webm',
    };
    const fileExtension = extensionMap[mimeType] || 'mp3';

    // Convert blob to base64
    const base64 = await blobToBase64(blob);

    // Upload to Supabase Storage
    const result = await uploadAudioBlobAction(
      base64,
      storyId,
      mimeType,
      fileExtension
    );

    if (result.error) {
      console.error('Failed to upload audio to Supabase:', result.error);
      return null;
    }

    return result.audioUrl;
  } catch (error) {
    console.error('Error uploading audio from IndexedDB:', error);
    return null;
  }
}

/**
 * Check if audioId is a URL (Supabase Storage) or IndexedDB key
 */
export function isAudioUrl(audioId: string | undefined): boolean {
  if (!audioId) return false;
  return audioId.startsWith('http://') || audioId.startsWith('https://');
}

