/**
 * Video Upload Service
 * Handles video upload operations to storage
 */

import type { IVeoVideoRepository } from '@/services/video-coordination/interfaces/IVideoRepository';

/**
 * Upload options
 */
export interface VideoUploadOptions {
  readonly storyId: string;
  readonly userId: string;
  readonly pageNumber?: number;
}

/**
 * Video Upload Service
 * Encapsulates video upload logic
 * Dependencies are required - no optional parameters for modern code
 */
export class VideoUploadService {
  constructor(
    private readonly repository: IVeoVideoRepository
  ) {}

  /**
   * Upload extended video
   * @param videoBlob - Video blob to upload
   * @param options - Upload options
   * @returns Public URL of the uploaded video
   */
  async uploadExtendedVideo(
    videoBlob: Blob,
    options: VideoUploadOptions
  ): Promise<string> {
    const { storyId, userId, pageNumber } = options;

    return this.repository.uploadExtendedVeoVideo(
      videoBlob,
      storyId,
      userId,
      pageNumber
    );
  }

  /**
   * Upload regular video
   * @param videoBlob - Video blob to upload
   * @param options - Upload options
   * @returns Public URL of the uploaded video
   */
  async uploadVideo(
    videoBlob: Blob,
    options: VideoUploadOptions
  ): Promise<string> {
    const { storyId, userId, pageNumber } = options;

    return this.repository.uploadVeoVideo(
      videoBlob,
      storyId,
      userId,
      pageNumber
    );
  }
}
