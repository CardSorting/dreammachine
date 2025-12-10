'use server';

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import { 
  generateVideoFromPrompt, 
  generateVideoFromImage, 
  extendVeoVideo,
  generateVideoWithReferences,
  pollVeoOperation,
  TextToVideoGenerator,
  ImageToVideoGenerator,
  VideoExtensionGenerator,
  ReferenceImageGenerator,
} from '@/services/veo';
import type { 
  VeoVideoConfig, 
  VeoReferenceImage, 
  VeoVideoExtensionConfig 
} from '@/services/veo/types';
import {
  validatePrompt,
  validateImageData,
  validateVideoUri,
  validateAudioId,
  validateStoryId,
  validateReferenceImages,
} from '@/lib/veo/actions/validation';
import {
  uploadVideoIfNeeded,
  uploadExtendedVideoIfNeeded,
} from '@/lib/veo/actions/uploadHelpers';
import { downloadVideoFromUri } from '@/services/veo/server/videoDownloadService';
import { getAudioBlobFromStorage } from '@/services/veo/server/audioStorageService';
import { getVideoCache } from '@/services/veo/utils/videoCache';

/**
 * Generate a Veo video from a text prompt
 * 
 * @param prompt - Text description for the video
 * @param config - Optional configuration for video generation
 * @param storyId - Optional story ID for storage organization
 * @param pageNumber - Optional page number for storage organization
 * @param returnOperationOnly - If true, return operation name without waiting for completion
 * @returns Video URL and metadata, or error
 */
export async function generateVeoVideoAction(
  prompt: string,
  config?: VeoVideoConfig,
  storyId?: string,
  pageNumber?: number,
  returnOperationOnly?: boolean
): Promise<{ 
  success: boolean; 
  videoUrl?: string; 
  error?: string;
  operationName?: string; // For async polling
}> {
  try {
    const userId = await requireServerUserId();
    validatePrompt(prompt);

    const generator = new TextToVideoGenerator();
    const result = await generator.generateWithPrompt(
      prompt, 
      config, 
      { returnOperationOnly }
    );

    const videoUrl = await uploadVideoIfNeeded(
      storyId,
      userId,
      pageNumber,
      result.videoBlob,
      returnOperationOnly
    );

    return {
      success: true,
      videoUrl,
      operationName: result.operationName,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Generate a Veo video from an image (image-to-video)
 * 
 * @param prompt - Text description for the video
 * @param imageData - Base64 encoded image data
 * @param config - Optional configuration for video generation
 * @param storyId - Optional story ID for storage organization
 * @param pageNumber - Optional page number for storage organization
 * @param returnOperationOnly - If true, return operation name without waiting for completion
 * @returns Video URL and metadata, or error
 */
export async function generateVeoVideoFromImageAction(
  prompt: string,
  imageData: string,
  config?: VeoVideoConfig,
  storyId?: string,
  pageNumber?: number,
  returnOperationOnly?: boolean
): Promise<{ 
  success: boolean; 
  videoUrl?: string; 
  error?: string;
  operationName?: string;
}> {
  try {
    const userId = await requireServerUserId();
    validatePrompt(prompt);
    validateImageData(imageData);

    const generator = new ImageToVideoGenerator();
    const result = await generator.generateFromImage(
      prompt, 
      imageData, 
      config, 
      { returnOperationOnly }
    );

    const videoUrl = await uploadVideoIfNeeded(
      storyId,
      userId,
      pageNumber,
      result.videoBlob,
      returnOperationOnly
    );

    return {
      success: true,
      videoUrl,
      operationName: result.operationName,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Extend a Veo video beyond 8 seconds
 * 
 * @param videoUrl - URL of the original Veo video (must be from a previous Veo generation)
 * @param prompt - Optional prompt for the extension
 * @param extensionConfig - Extension configuration
 * @param baseConfig - Base video configuration
 * @param storyId - Optional story ID for storage organization
 * @param pageNumber - Optional page number for storage organization
 * @returns Extended video URL and metadata, or error
 */
export async function extendVeoVideoAction(
  videoUrl: string,
  prompt: string,
  extensionConfig: VeoVideoExtensionConfig,
  baseConfig?: VeoVideoConfig,
  storyId?: string,
  pageNumber?: number
): Promise<{
  success: boolean;
  videoUrl?: string;
  extendedVideoUrl?: string;
  error?: string;
  operationName?: string;
}> {
  try {
    const userId = await requireServerUserId();
    validateVideoUri(videoUrl);
    validatePrompt(prompt);

    const generator = new VideoExtensionGenerator();
    const result = await generator.extendVideo(
      videoUrl,
      prompt,
      extensionConfig,
      baseConfig
    );

    const extendedVideoUrl = await uploadExtendedVideoIfNeeded(
      storyId,
      userId,
      pageNumber,
      result.videoBlob
    );

    return {
      success: true,
      videoUrl, // Original video URL
      extendedVideoUrl: extendedVideoUrl || result.videoUri,
      operationName: result.operationName,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Generate a Veo video with reference images for character consistency
 * 
 * @param prompt - Text description for the video
 * @param referenceImages - Up to 3 reference images
 * @param config - Optional configuration for video generation
 * @param storyId - Optional story ID for storage organization
 * @param pageNumber - Optional page number for storage organization
 * @returns Video URL and metadata, or error
 */
export async function generateVeoVideoWithReferencesAction(
  prompt: string,
  referenceImages: VeoReferenceImage[],
  config?: VeoVideoConfig,
  storyId?: string,
  pageNumber?: number
): Promise<{
  success: boolean;
  videoUrl?: string;
  error?: string;
  operationName?: string;
}> {
  try {
    const userId = await requireServerUserId();
    validatePrompt(prompt);
    validateReferenceImages(referenceImages);

    const generator = new ReferenceImageGenerator();
    const result = await generator.generateWithReferences(
      prompt,
      referenceImages,
      config
    );

    const videoUrl = await uploadVideoIfNeeded(
      storyId,
      userId,
      pageNumber,
      result.videoBlob,
      false
    );

    return {
      success: true,
      videoUrl: videoUrl || result.videoUri,
      operationName: result.operationName,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Generate a Veo video as a transition between static images
 * 
 * @param prompt - Text description for the transition video
 * @param startImageData - Base64 encoded starting image
 * @param endImageData - Base64 encoded ending image (optional, for interpolation)
 * @param config - Optional configuration for video generation
 * @param storyId - Optional story ID for storage organization
 * @param pageNumber - Optional page number for storage organization
 * @returns Video URL and metadata, or error
 */
export async function generateVeoTransitionAction(
  prompt: string,
  startImageData: string,
  endImageData?: string,
  config?: VeoVideoConfig,
  storyId?: string,
  pageNumber?: number
): Promise<{
  success: boolean;
  videoUrl?: string;
  error?: string;
  operationName?: string;
}> {
  try {
    const userId = await requireServerUserId();
    validatePrompt(prompt);
    validateImageData(startImageData);

    const generator = new ImageToVideoGenerator();
    
    // If endImageData is provided, use interpolation (first and last frame)
    if (endImageData && endImageData.trim().length > 0) {
      // For interpolation, we need to use the reference image generator with first and last frame
      // This is a simplified version - full implementation would use the interpolation API
      const result = await generator.generateFromImage(prompt, startImageData, config);
      
      const videoUrl = await uploadVideoIfNeeded(
        storyId,
        userId,
        pageNumber,
        result.videoBlob,
        false
      );

      return {
        success: true,
        videoUrl,
        operationName: result.operationName,
      };
    } else {
      // Simple image-to-video transition
      const result = await generator.generateFromImage(prompt, startImageData, config);
      
      const videoUrl = await uploadVideoIfNeeded(
        storyId,
        userId,
        pageNumber,
        result.videoBlob,
        false
      );

      return {
        success: true,
        videoUrl,
        operationName: result.operationName,
      };
    }
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Extend Veo video and replace audio with story audio
 * Queues a job to extend the video and replace its audio track
 * 
 * @param videoUri - URI of the original Veo video
 * @param audioId - Story audio ID to use
 * @param extensionConfig - Configuration for video extension
 * @param storyId - Story ID
 * @param pageNumber - Optional page number
 * @returns Job ID and status, or error
 */
export async function extendVeoVideoWithAudioAction(
  videoUri: string,
  audioId: string,
  extensionConfig: VeoVideoExtensionConfig,
  storyId: string,
  pageNumber?: number
): Promise<{
  success: boolean;
  jobId?: string;
  error?: string;
}> {
  try {
    const userId = await requireServerUserId();
    validateVideoUri(videoUri);
    validateAudioId(audioId);
    validateStoryId(storyId);

    // Check cache first
    const cache = getVideoCache();
    const cacheKey = cache.generateKey('processed-video', {
      videoUri,
      audioId,
      extensionConfig,
    });
    
    const cached = cache.get(cacheKey);
    if (cached && cached.videoUrl) {
      return {
        success: true,
        // Return a special job ID indicating cache hit
        jobId: `cached-${cacheKey}`,
      };
    }

    // Import queue service dynamically to avoid circular dependencies
    const { enqueueVideoProcessing } = await import('@/lib/queues/queueService');
    
    const { jobId } = await enqueueVideoProcessing({
      type: 'extend-and-replace-audio',
      userId,
      input: {
        videoUri,
        audioId,
        extensionConfig: {
          extensionSeconds: extensionConfig.extensionSeconds,
          prompt: extensionConfig.prompt,
          maxExtensions: extensionConfig.maxExtensions,
        },
        storyId,
        pageNumber,
      },
    });

    return {
      success: true,
      jobId,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Generate a short video clip for a key narrative moment
 * 
 * @param prompt - Text description for the key moment
 * @param imageData - Base64 encoded image data (optional)
 * @param config - Optional configuration (typically shorter duration for key moments)
 * @param storyId - Optional story ID for storage organization
 * @param pageNumber - Optional page number for storage organization
 * @returns Video URL and metadata, or error
 */
export async function generateKeyMomentClipAction(
  prompt: string,
  imageData?: string,
  config?: VeoVideoConfig,
  storyId?: string,
  pageNumber?: number
): Promise<{
  success: boolean;
  videoUrl?: string;
  error?: string;
  operationName?: string;
}> {
  try {
    const userId = await requireServerUserId();
    validatePrompt(prompt);

    // Key moments typically use shorter durations (4-6 seconds)
    const keyMomentConfig: VeoVideoConfig = {
      durationSeconds: "4", // Shorter for key moments
      ...config,
    };

    let result;
    if (imageData && imageData.trim().length > 0) {
      const generator = new ImageToVideoGenerator();
      result = await generator.generateFromImage(prompt, imageData, keyMomentConfig);
    } else {
      const generator = new TextToVideoGenerator();
      result = await generator.generateWithPrompt(prompt, keyMomentConfig);
    }

    const videoUrl = await uploadVideoIfNeeded(
      storyId,
      userId,
      pageNumber,
      result.videoBlob,
      false
    );

    return {
      success: true,
      videoUrl,
      operationName: result.operationName,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Poll a Veo operation status
 * 
 * @param operationName - Name of the operation to poll
 * @returns Operation status and result if complete
 */
export async function pollVeoOperationAction(
  operationName: string
): Promise<{
  success: boolean;
  done?: boolean;
  videoUrl?: string;
  error?: string;
}> {
  try {
    if (!operationName || operationName.trim().length === 0) {
      return { success: false, error: 'Operation name is required' };
    }

    const operation = await pollVeoOperation(operationName);

    if (operation.error) {
      return {
        success: false,
        error: operation.error.message,
      };
    }

    if (operation.done && operation.response?.generatedVideos?.[0]?.video?.uri) {
      // Operation complete - return the URI
      return {
        success: true,
        done: true,
        videoUrl: operation.response.generatedVideos[0].video.uri,
      };
    }

    return {
      success: true,
      done: operation.done,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Get video and audio blobs for client-side audio replacement
 * 
 * @param videoUri - URI of the Veo video
 * @param audioId - Story audio ID
 * @param storyId - Story ID
 * @returns Video and audio blobs as base64 strings for client-side processing
 */
export async function getVideoAndAudioBlobsAction(
  videoUri: string,
  audioId: string,
  storyId: string
): Promise<{
  success: boolean;
  videoBlobBase64?: string;
  audioBlobBase64?: string;
  error?: string;
}> {
  try {
    const userId = await requireServerUserId();
    validateVideoUri(videoUri);
    validateAudioId(audioId);
    validateStoryId(storyId);

    // Download video and audio blobs
    const videoBlob = await downloadVideoFromUri(videoUri);
    const audioBlob = await getAudioBlobFromStorage(audioId, userId, storyId);

    // Convert to base64 for transfer to client
    const videoArrayBuffer = await videoBlob.arrayBuffer();
    const audioArrayBuffer = await audioBlob.arrayBuffer();
    
    const videoBase64 = Buffer.from(videoArrayBuffer).toString('base64');
    const audioBase64 = Buffer.from(audioArrayBuffer).toString('base64');

    return {
      success: true,
      videoBlobBase64: videoBase64,
      audioBlobBase64: audioBase64,
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}
