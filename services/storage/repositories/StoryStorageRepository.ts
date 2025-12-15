/**
 * Story Storage Repository
 * High-level operations for managing all story-related files
 * Composes audio and image repositories for complete story file management
 * 
 * @module services/storage/repositories/StoryStorageRepository
 */

import type { DeleteResult } from '../core/types';
import { getAuthenticatedClient } from '../core/auth';
import { validateRequiredParams } from '../core/validation';
import { getAudioRepository, type IAudioRepository } from './AudioRepository';
import { getImageRepository, type IImageRepository } from './ImageRepository';
import { createLogger } from '@/services/shared/logging/ImageGenerationLogger';

const logger = createLogger('StoryStorageRepository');

/**
 * Story file deletion result
 */
export interface StoryFilesDeleteResult {
  readonly success: boolean;
  readonly audioDeleted: number;
  readonly imagesDeleted: number;
  readonly totalDeleted: number;
  readonly errors: string[];
}

/**
 * Story Storage Repository Interface
 */
export interface IStoryStorageRepository {
  deleteAllFiles(storyId: string, userId: string): Promise<StoryFilesDeleteResult>;
}

/**
 * Story Storage Repository Implementation
 * Coordinates deletion of all files associated with a story
 */
export class StoryStorageRepository implements IStoryStorageRepository {
  private readonly audioRepo: IAudioRepository;
  private readonly imageRepo: IImageRepository;

  constructor(
    audioRepo?: IAudioRepository,
    imageRepo?: IImageRepository
  ) {
    this.audioRepo = audioRepo || getAudioRepository();
    this.imageRepo = imageRepo || getImageRepository();
  }

  /**
   * Delete all files for a story (audio and images)
   * 
   * @param storyId - Story ID
   * @param userId - User ID
   * @returns Combined deletion result
   */
  async deleteAllFiles(storyId: string, userId: string): Promise<StoryFilesDeleteResult> {
    validateRequiredParams({ storyId, userId }, ['storyId', 'userId']);

    logger.info('Deleting all files for story', { storyId });

    const errors: string[] = [];
    let audioDeleted = 0;
    let imagesDeleted = 0;

    // Delete audio (don't fail if not found)
    try {
      const audioResult = await this.audioRepo.delete(storyId, userId);
      audioDeleted = audioResult.filesDeleted;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      // Only log if it's not a 404 (file not found is expected)
      if (!message.includes('404') && !message.includes('not found')) {
        logger.warn('Failed to delete audio', { storyId, error: message });
        errors.push(`Audio deletion failed: ${message}`);
      }
    }

    // Delete all images
    try {
      const imageResult = await this.imageRepo.deleteAllForStory(storyId, userId);
      imagesDeleted = imageResult.filesDeleted;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.warn('Failed to delete images', { storyId, error: message });
      errors.push(`Image deletion failed: ${message}`);
    }

    const totalDeleted = audioDeleted + imagesDeleted;

    logger.info('Story files deleted', {
      storyId,
      audioDeleted,
      imagesDeleted,
      totalDeleted,
      hasErrors: errors.length > 0,
    });

    return {
      success: errors.length === 0,
      audioDeleted,
      imagesDeleted,
      totalDeleted,
      errors,
    };
  }
}

// Singleton instance
let storyStorageRepositoryInstance: StoryStorageRepository | null = null;

/**
 * Get the story storage repository instance
 */
export function getStoryStorageRepository(): IStoryStorageRepository {
  if (!storyStorageRepositoryInstance) {
    storyStorageRepositoryInstance = new StoryStorageRepository();
  }
  return storyStorageRepositoryInstance;
}
