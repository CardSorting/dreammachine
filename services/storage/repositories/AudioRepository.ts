/**
 * Audio Storage Repository
 * High-level operations for audio file storage
 * 
 * @module services/storage/repositories/AudioRepository
 */

import type { AudioUploadOptions, UploadResult, DeleteResult } from '../core/types';
import { getAuthenticatedClient } from '../core/auth';
import { validateRequiredParams, validateAudioFile, getExtensionFromContentType } from '../core/validation';
import { buildAudioPath, buildStoryDirectory, getPossibleAudioPaths } from '../core/paths';
import { uploadToStorage, deleteFromStorage, listFiles, getPublicUrl, getPublicUrlIfExists } from '../core/operations';
import { withRetry, withTiming } from '../core/resilience';
import { CACHE_CONTROL, AUDIO_EXTENSIONS } from '../core/config';
import { createLogger } from '@/services/shared/logging';

const logger = createLogger('AudioRepository');

/**
 * Audio Repository Interface
 */
export interface IAudioRepository {
  uploadFromFile(file: File, storyId: string, userId: string, options?: AudioUploadOptions): Promise<UploadResult>;
  uploadFromBlob(blob: Blob, storyId: string, userId: string, options?: AudioUploadOptions): Promise<UploadResult>;
  getUrl(userId: string, storyId: string, options?: { fileExtension?: string }): Promise<string | null>;
  delete(storyId: string, userId: string): Promise<DeleteResult>;
}

/**
 * Audio Repository Implementation
 * Encapsulates all audio storage operations
 */
export class AudioRepository implements IAudioRepository {
  /**
   * Upload audio file
   * 
   * @param file - Audio file to upload
   * @param storyId - Story ID
   * @param userId - User ID
   * @param options - Upload options
   * @returns Upload result with public URL
   */
  async uploadFromFile(
    file: File,
    storyId: string,
    userId: string,
    options: AudioUploadOptions = {}
  ): Promise<UploadResult> {
    // Validate inputs
    validateRequiredParams({ storyId, userId }, ['storyId', 'userId']);
    
    const contentType = options.contentType || file.type;
    validateAudioFile(file.size, contentType);

    // Authenticate
    const { client } = await getAuthenticatedClient(userId);

    // Build path
    const extension = options.fileExtension || file.name.split('.').pop() || 'mp3';
    const storagePath = buildAudioPath(userId, storyId, extension);

    logger.info('Uploading audio file', {
      storyId,
      path: storagePath.path,
      size: file.size,
    });

    // Upload with long cache (audio rarely changes)
    return uploadToStorage(client, storagePath, file, {
      contentType,
      cacheControl: options.cacheControl || CACHE_CONTROL.IMMUTABLE,
      upsert: options.upsert ?? true,
    });
  }

  /**
   * Upload audio from blob
   * 
   * @param blob - Audio blob to upload
   * @param storyId - Story ID
   * @param userId - User ID
   * @param options - Upload options
   * @returns Upload result with public URL
   */
  async uploadFromBlob(
    blob: Blob,
    storyId: string,
    userId: string,
    options: AudioUploadOptions = {}
  ): Promise<UploadResult> {
    // Validate inputs
    validateRequiredParams({ storyId, userId }, ['storyId', 'userId']);
    
    const contentType = options.contentType || blob.type || 'audio/mpeg';
    validateAudioFile(blob.size, contentType);

    // Authenticate
    const { client } = await getAuthenticatedClient(userId);

    // Build path
    const extension = options.fileExtension || getExtensionFromContentType(contentType);
    const storagePath = buildAudioPath(userId, storyId, extension);

    logger.info('Uploading audio blob', {
      storyId,
      path: storagePath.path,
      size: blob.size,
    });

    return uploadToStorage(client, storagePath, blob, {
      contentType,
      cacheControl: options.cacheControl || CACHE_CONTROL.IMMUTABLE,
      upsert: options.upsert ?? true,
    });
  }

  /**
   * Get audio URL for a story
   * Tries different extensions to find the audio file
   * 
   * @param userId - User ID
   * @param storyId - Story ID
   * @param options - Options (specific extension to try first)
   * @returns Public URL or null if not found
   */
  async getUrl(
    userId: string,
    storyId: string,
    options: { fileExtension?: string } = {}
  ): Promise<string | null> {
    validateRequiredParams({ userId, storyId }, ['userId', 'storyId']);

    const { client } = await getAuthenticatedClient(userId);
    const directory = buildStoryDirectory(userId, storyId);

    // If specific extension provided, try it first
    if (options.fileExtension) {
      const storagePath = buildAudioPath(userId, storyId, options.fileExtension);
      const url = await getPublicUrlIfExists(client, storagePath);
      if (url) return url;
    }

    // Try all possible extensions
    const possiblePaths = getPossibleAudioPaths(userId, storyId);
    
    for (const storagePath of possiblePaths) {
      const url = await getPublicUrlIfExists(client, storagePath);
      if (url) return url;
    }

    // Fallback: list directory and find audio file
    const audioPath = buildAudioPath(userId, storyId, 'mp3'); // Use any extension for bucket reference
    const files = await listFiles(client, audioPath.bucket, directory, { limit: 10 });
    const audioFile = files.find(f => f.name.startsWith('audio.'));
    
    if (audioFile) {
      const extension = audioFile.name.split('.').pop() || 'mp3';
      const finalPath = buildAudioPath(userId, storyId, extension);
      return getPublicUrl(client, finalPath);
    }

    return null;
  }

  /**
   * Delete audio for a story
   * 
   * @param storyId - Story ID
   * @param userId - User ID
   * @returns Delete result
   */
  async delete(storyId: string, userId: string): Promise<DeleteResult> {
    validateRequiredParams({ storyId, userId }, ['storyId', 'userId']);

    const { client } = await getAuthenticatedClient(userId);
    const directory = buildStoryDirectory(userId, storyId);

    logger.info('Deleting audio files', { storyId, directory });

    // List all files in the story directory
    const storagePath = buildAudioPath(userId, storyId, 'mp3'); // Use any extension for bucket reference
    const files = await listFiles(client, storagePath.bucket, directory);
    
    // Filter for audio files only
    const audioPaths = files
      .filter(f => f.name.startsWith('audio.'))
      .map(f => `${directory}/${f.name}`);

    if (audioPaths.length === 0) {
      return {
        success: true,
        filesDeleted: 0,
        deletedPaths: [],
      };
    }

    return deleteFromStorage(client, storagePath.bucket, audioPaths);
  }
}

// Singleton instance
let audioRepositoryInstance: AudioRepository | null = null;

/**
 * Get the audio repository instance
 */
export function getAudioRepository(): IAudioRepository {
  if (!audioRepositoryInstance) {
    audioRepositoryInstance = new AudioRepository();
  }
  return audioRepositoryInstance;
}
