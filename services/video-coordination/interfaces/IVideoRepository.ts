/**
 * Video Repository Interface
 */

/**
 * Video repository interface
 * Abstracts video storage operations
 */
export interface IVideoRepository {
  /**
   * Upload a video file
   */
  uploadVideo(
    blob: Blob,
    storyId: string,
    userId: string,
    fileName?: string
  ): Promise<string>;

  /**
   * Get video URL
   */
  getVideoUrl(
    storyId: string,
    userId: string,
    fileName?: string
  ): Promise<string | null>;

  /**
   * Delete video
   */
  deleteVideo(
    storyId: string,
    userId: string,
    fileName?: string
  ): Promise<void>;
}

/**
 * Veo-specific video repository interface
 * Extends base repository with Veo-specific operations
 */
export interface IVeoVideoRepository {
  /**
   * Upload Veo-generated video
   */
  uploadVeoVideo(
    videoBlob: Blob,
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<string>;

  /**
   * Upload extended Veo video
   */
  uploadExtendedVeoVideo(
    videoBlob: Blob,
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<string>;

  /**
   * Get Veo video URL
   */
  getVeoVideoUrl(
    storyId: string,
    userId: string,
    pageNumber?: number
  ): Promise<string | null>;
}
