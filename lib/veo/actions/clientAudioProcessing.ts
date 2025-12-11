/**
 * Client-side audio replacement utility
 * This utility handles audio replacement using WebCodecs in the browser
 * 
 * Note: This is a client-side utility function, not a server action.
 * It should be called from client components after fetching video/audio blobs
 * via server actions.
 */

import { createAudioReplacementOrchestrator } from '@/services/veo/client/factories/audioReplacementFactory';
import { createVideoCoordinationService } from '@/services/video-coordination';

/**
 * Replace audio in a Veo video (client-side)
 * 
 * @param videoBlob - Video blob to process
 * @param audioBlob - Audio blob to replace with
 * @param userId - User ID
 * @param storyId - Story ID
 * @param pageNumber - Optional page number
 * @param onProgress - Optional progress callback
 * @returns Video URL of the processed video
 */
export async function replaceVeoAudioClient(
  videoBlob: Blob,
  audioBlob: Blob,
  userId: string,
  storyId: string,
  pageNumber?: number,
  onProgress?: (progress: number) => void
): Promise<{ success: boolean; videoUrl?: string; error?: string }> {
  try {
    if (onProgress) onProgress(0);

    // Create orchestrator and replace audio track (client-side using WebCodecs)
    if (onProgress) onProgress(10);
    const orchestrator = createAudioReplacementOrchestrator();
    const processedVideoBlob = await orchestrator.replaceAudio(
      videoBlob,
      audioBlob,
      (progress) => {
        if (onProgress) {
          // Map 0-100% to 10-90%
          onProgress(10 + (progress * 0.8));
        }
      }
    );

    // Upload processed video
    if (onProgress) onProgress(90);
    const coordination = createVideoCoordinationService();
    const repository = coordination.getVeoVideoRepository();
    const videoUrl = await repository.uploadVeoVideo(
      processedVideoBlob,
      storyId,
      userId,
      pageNumber
    );

    if (onProgress) onProgress(100);

    return {
      success: true,
      videoUrl,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}
