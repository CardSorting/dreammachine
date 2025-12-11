import { generateVideoThumbnail, getVideoDuration } from '../../video-coordination/shared/video/videoUtils';

export interface UploadMetadata {
  thumbnail: Blob;
  duration: number;
}

/**
 * Prepare upload metadata in parallel.
 * Generates thumbnail and extracts duration simultaneously.
 * 
 * @param videoBlob - Video blob to process
 * @returns Promise with thumbnail blob and duration
 */
export async function prepareUploadMetadata(
  videoBlob: Blob
): Promise<UploadMetadata> {
  // Process thumbnail and duration in parallel
  const [thumbnail, duration] = await Promise.all([
    generateVideoThumbnail(videoBlob),
    getVideoDuration(videoBlob)
  ]);

  return { thumbnail, duration };
}

/**
 * Create FormData for video upload with all required fields.
 * 
 * @param videoBlob - Video blob
 * @param metadata - Upload metadata (thumbnail, duration)
 * @param description - Optional video description
 * @returns FormData ready for upload
 */
export function createUploadFormData(
  videoBlob: Blob,
  metadata: UploadMetadata,
  description?: string
): FormData {
  const formData = new FormData();
  formData.append('video', videoBlob, 'video.mp4');
  formData.append('thumbnail', metadata.thumbnail, 'thumbnail.png');
  formData.append('duration', metadata.duration.toString());
  
  if (description) {
    formData.append('description', description);
  }

  return formData;
}
