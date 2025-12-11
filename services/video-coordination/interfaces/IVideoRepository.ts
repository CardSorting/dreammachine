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
