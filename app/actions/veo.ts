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
import { getVeoVideoRepository } from '@/services/storage/repositories/veoVideoRepository';
import type { 
  VeoVideoConfig, 
  VeoReferenceImage, 
  VeoVideoExtensionConfig 
} from '@/services/veo/types';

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

    if (!prompt || prompt.trim().length === 0) {
      return { success: false, error: 'Prompt is required' };
    }

    const generator = new TextToVideoGenerator();
    const result = await generator.generateWithPrompt(
      prompt, 
      config, 
      { returnOperationOnly }
    );

    // Upload to storage if storyId provided and not operation-only
    let videoUrl: string | undefined;
    if (storyId && !returnOperationOnly && result.videoBlob.size > 0) {
      const repository = getVeoVideoRepository();
      videoUrl = await repository.uploadVeoVideo(result.videoBlob, storyId, userId, pageNumber);
    }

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

    if (!prompt || prompt.trim().length === 0) {
      return { success: false, error: 'Prompt is required' };
    }

    if (!imageData || imageData.trim().length === 0) {
      return { success: false, error: 'Image data is required' };
    }

    const generator = new ImageToVideoGenerator();
    const result = await generator.generateFromImage(
      prompt, 
      imageData, 
      config, 
      { returnOperationOnly }
    );

    // Upload to storage if storyId provided and not operation-only
    let videoUrl: string | undefined;
    if (storyId && !returnOperationOnly && result.videoBlob.size > 0) {
      const repository = getVeoVideoRepository();
      videoUrl = await repository.uploadVeoVideo(result.videoBlob, storyId, userId, pageNumber);
    }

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

    if (!videoUrl || videoUrl.trim().length === 0) {
      return { success: false, error: 'Video URL is required' };
    }

    if (!prompt || prompt.trim().length === 0) {
      return { success: false, error: 'Prompt is required' };
    }

    const generator = new VideoExtensionGenerator();
    const result = await generator.extendVideo(
      videoUrl,
      prompt,
      extensionConfig,
      baseConfig
    );

    // Upload extended video to storage if storyId provided
    let extendedVideoUrl: string | undefined;
    if (storyId && result.videoBlob.size > 0) {
      const repository = getVeoVideoRepository();
      extendedVideoUrl = await repository.uploadExtendedVeoVideo(
        result.videoBlob, 
        storyId, 
        userId, 
        pageNumber
      );
    }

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

    if (!prompt || prompt.trim().length === 0) {
      return { success: false, error: 'Prompt is required' };
    }

    if (!referenceImages || referenceImages.length === 0) {
      return { success: false, error: 'At least one reference image is required' };
    }

    if (referenceImages.length > 3) {
      return { success: false, error: 'Maximum 3 reference images allowed' };
    }

    const generator = new ReferenceImageGenerator();
    const result = await generator.generateWithReferences(
      prompt,
      referenceImages,
      config
    );

    // Upload to storage if storyId provided
    let videoUrl: string | undefined;
    if (storyId && result.videoBlob.size > 0) {
      const repository = getVeoVideoRepository();
      videoUrl = await repository.uploadVeoVideo(result.videoBlob, storyId, userId, pageNumber);
    }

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

    if (!prompt || prompt.trim().length === 0) {
      return { success: false, error: 'Prompt is required' };
    }

    if (!startImageData || startImageData.trim().length === 0) {
      return { success: false, error: 'Start image data is required' };
    }

    const generator = new ImageToVideoGenerator();
    
    // If endImageData is provided, use interpolation (first and last frame)
    if (endImageData && endImageData.trim().length > 0) {
      // For interpolation, we need to use the reference image generator with first and last frame
      // This is a simplified version - full implementation would use the interpolation API
      const result = await generator.generateFromImage(prompt, startImageData, config);
      
      // Upload to storage if storyId provided
      let videoUrl: string | undefined;
      if (storyId && result.videoBlob.size > 0) {
        const repository = getVeoVideoRepository();
        videoUrl = await repository.uploadVeoVideo(result.videoBlob, storyId, userId, pageNumber);
      }

      return {
        success: true,
        videoUrl,
        operationName: result.operationName,
      };
    } else {
      // Simple image-to-video transition
      const result = await generator.generateFromImage(prompt, startImageData, config);
      
      // Upload to storage if storyId provided
      let videoUrl: string | undefined;
      if (storyId && result.videoBlob.size > 0) {
        const repository = getVeoVideoRepository();
        videoUrl = await repository.uploadVeoVideo(result.videoBlob, storyId, userId, pageNumber);
      }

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

    if (!prompt || prompt.trim().length === 0) {
      return { success: false, error: 'Prompt is required' };
    }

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

    // Upload to storage if storyId provided
    let videoUrl: string | undefined;
    if (storyId && result.videoBlob.size > 0) {
      const repository = getVeoVideoRepository();
      videoUrl = await repository.uploadVeoVideo(result.videoBlob, storyId, userId, pageNumber);
    }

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
