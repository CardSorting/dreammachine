/**
 * Shared upload utilities for Veo actions
 */

import { getVeoVideoRepository } from '@/services/storage/repositories/veoVideoRepository';

/**
 * Upload video if conditions are met
 */
export async function uploadVideoIfNeeded(
  storyId: string | undefined,
  userId: string,
  pageNumber: number | undefined,
  videoBlob: Blob,
  returnOperationOnly?: boolean
): Promise<string | undefined> {
  if (!storyId || returnOperationOnly || videoBlob.size === 0) {
    return undefined;
  }
  
  const repository = getVeoVideoRepository();
  return repository.uploadVeoVideo(videoBlob, storyId, userId, pageNumber);
}

/**
 * Upload extended video if conditions are met
 */
export async function uploadExtendedVideoIfNeeded(
  storyId: string | undefined,
  userId: string,
  pageNumber: number | undefined,
  videoBlob: Blob
): Promise<string | undefined> {
  if (!storyId || videoBlob.size === 0) {
    return undefined;
  }
  
  const repository = getVeoVideoRepository();
  return repository.uploadExtendedVeoVideo(videoBlob, storyId, userId, pageNumber);
}
