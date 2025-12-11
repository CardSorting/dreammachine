/**
 * Video Upload Service Interface
 */

/**
 * Upload options
 */
export interface VideoUploadOptions {
  readonly storyId: string;
  readonly userId: string;
  readonly pageNumber?: number;
}

/**
 * Video upload service interface
 */
export interface IVideoUploadService {
  /**
   * Upload extended video
   * @param videoBlob - Video blob to upload
   * @param options - Upload options
   * @returns Public URL of the uploaded video
   */
  uploadExtendedVideo(
    videoBlob: Blob,
    options: VideoUploadOptions
  ): Promise<string>;

  /**
   * Upload regular video
   * @param videoBlob - Video blob to upload
   * @param options - Upload options
   * @returns Public URL of the uploaded video
   */
  uploadVideo(
    videoBlob: Blob,
    options: VideoUploadOptions
  ): Promise<string>;
}
