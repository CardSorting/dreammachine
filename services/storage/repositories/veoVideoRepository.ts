/**
 * Veo-specific video storage repository
 * Extends base repository with Veo-specific operations
 * 
 * ⚠️ SERVER-ONLY: This module can only be used in server-side code.
 */

import type { VideoRepository } from './videoRepository';

/**
 * Veo video repository
 * Handles Veo-specific video storage patterns
 */
export class VeoVideoRepository {
  private baseRepository: VideoRepository;

  constructor(baseRepository?: VideoRepository) {
    if (baseRepository) {
      this.baseRepository = baseRepository;
    } else {
      // Runtime guard: prevent usage in client-side code
      if (typeof window !== 'undefined') {
        throw new Error(
          'VeoVideoRepository cannot be used in client-side code. ' +
          'This module is server-only.'
        );
      }
      // Dynamic import to avoid importing server-only code in client components
      const { getVideoRepository } = require('./videoRepository');
      this.baseRepository = getVideoRepository();
    }
  }

  /**
   * Upload Veo-generated video
   * @param videoBlob - Veo-generated video blob
   * @param storyId - Story ID
   * @param pageNumber - Optional page number (for per-page videos)
   * @param userId - User ID
   * @returns Public URL of the uploaded video
   */
  async uploadVeoVideo(
    videoBlob: Blob,
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<string> {
    // Generate file name: veo-page-{pageNumber}.mp4 or veo.mp4 if no page number
    const fileName = pageNumber 
      ? `veo-page-${pageNumber}.mp4`
      : 'veo.mp4';

    return this.baseRepository.uploadVideo(videoBlob, storyId, userId, fileName);
  }

  /**
   * Get Veo video URL
   * @param storyId - Story ID
   * @param userId - User ID
   * @param pageNumber - Optional page number
   * @returns Public URL or null if not found
   */
  async getVeoVideoUrl(
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<string | null> {
    const fileName = pageNumber 
      ? `veo-page-${pageNumber}.mp4`
      : 'veo.mp4';

    return this.baseRepository.getVideoUrl(storyId, userId, fileName);
  }

  /**
   * Upload extended Veo video (beyond 8 seconds)
   * @param videoBlob - Extended video blob
   * @param storyId - Story ID
   * @param pageNumber - Optional page number
   * @param userId - User ID
   * @returns Public URL of the uploaded video
   */
  async uploadExtendedVeoVideo(
    videoBlob: Blob,
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<string> {
    const fileName = pageNumber 
      ? `veo-extended-page-${pageNumber}.mp4`
      : 'veo-extended.mp4';

    return this.baseRepository.uploadVideo(videoBlob, storyId, userId, fileName);
  }

  /**
   * Get extended Veo video URL
   */
  async getExtendedVeoVideoUrl(
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<string | null> {
    const fileName = pageNumber 
      ? `veo-extended-page-${pageNumber}.mp4`
      : 'veo-extended.mp4';

    return this.baseRepository.getVideoUrl(storyId, userId, fileName);
  }

  /**
   * Delete Veo video
   */
  async deleteVeoVideo(
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<void> {
    const fileName = pageNumber 
      ? `veo-page-${pageNumber}.mp4`
      : 'veo.mp4';

    return this.baseRepository.deleteVideo(storyId, userId, fileName);
  }
}

/**
 * Singleton repository instance
 */
let veoVideoRepositoryInstance: VeoVideoRepository | null = null;

export function getVeoVideoRepository(): VeoVideoRepository {
  // Runtime guard: prevent usage in client-side code
  if (typeof window !== 'undefined') {
    throw new Error(
      'getVeoVideoRepository cannot be used in client-side code. ' +
      'This function is server-only.'
    );
  }
  if (!veoVideoRepositoryInstance) {
    veoVideoRepositoryInstance = new VeoVideoRepository();
  }
  return veoVideoRepositoryInstance;
}
