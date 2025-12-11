/**
 * Client-side video utilities
 * Functions that require browser APIs (video element, canvas, etc.)
 */

/**
 * Generate video thumbnail from video blob
 * Extracts the first frame as a thumbnail image
 * 
 * @param videoBlob - Video blob
 * @returns Blob containing thumbnail image
 * @throws Error if thumbnail generation fails
 */
export async function generateVideoThumbnail(videoBlob: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // Create video element
    const video = document.createElement('video');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    // Set up video
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    // Create object URL for video
    const videoUrl = URL.createObjectURL(videoBlob);
    video.src = videoUrl;

    // Wait for video to load metadata
    video.onloadedmetadata = () => {
      // Set canvas size to video size (or square format)
      const size = Math.max(video.videoWidth, video.videoHeight);
      canvas.width = size;
      canvas.height = size;

      // Draw video frame at 0.1 seconds
      video.currentTime = 0.1;
    };

    // Capture frame when time is set
    video.onseeked = () => {
      try {
        // Draw video frame to canvas
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Convert canvas to blob
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(videoUrl);
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Failed to generate thumbnail'));
            }
          },
          'image/png',
          0.9
        );
      } catch (error) {
        URL.revokeObjectURL(videoUrl);
        reject(new Error(`Failed to generate thumbnail: ${error}`));
      }
    };

    video.onerror = (error) => {
      URL.revokeObjectURL(videoUrl);
      reject(new Error(`Video error: ${error}`));
    };

    // Load video
    video.load();
  });
}

/**
 * Get video duration from blob
 * 
 * @param videoBlob - Video blob
 * @returns Duration in seconds
 */
export async function getVideoDuration(videoBlob: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const videoUrl = URL.createObjectURL(videoBlob);
    video.src = videoUrl;

    video.onloadedmetadata = () => {
      URL.revokeObjectURL(videoUrl);
      resolve(video.duration);
    };

    video.onerror = (error) => {
      URL.revokeObjectURL(videoUrl);
      reject(new Error(`Failed to get video duration: ${error}`));
    };

    video.load();
  });
}
