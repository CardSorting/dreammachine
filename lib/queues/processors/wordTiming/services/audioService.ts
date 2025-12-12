/**
 * Audio Service for Word Timing Queue
 * Handles audio loading from storage and blob-to-buffer conversion
 */

import { getAudio } from '@/services/storageService';
import { logger } from '@/services/wordTiming/shared/logger';

const MAX_AUDIO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB

/**
 * Loads audio from storage and converts to Buffer
 * 
 * @param audioId - Audio storage ID
 * @returns Audio buffer
 * @throws Error if audio cannot be loaded or is invalid
 */
export async function loadAudioBuffer(audioId: string): Promise<Buffer> {
  if (!audioId) {
    throw new Error('Audio ID is required');
  }

  logger.info('Loading audio from storage...', { audioId });

  const audioBlob = await getAudio(audioId);
  
  if (!audioBlob) {
    throw new Error(`Audio not found for ID: ${audioId}`);
  }

  if (audioBlob.size === 0) {
    throw new Error(`Audio blob is empty for ID: ${audioId}`);
  }

  if (audioBlob.size > MAX_AUDIO_SIZE_BYTES) {
    throw new Error(
      `Audio file too large: ${(audioBlob.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed: ${MAX_AUDIO_SIZE_BYTES / (1024 * 1024)} MB.`
    );
  }

  const arrayBuffer = await audioBlob.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!buffer || buffer.length === 0) {
    throw new Error('Failed to convert audio blob to buffer');
  }

  logger.info('Audio loaded successfully', {
    audioId,
    size: `${(buffer.length / 1024).toFixed(2)} KB`,
  });

  return buffer;
}

