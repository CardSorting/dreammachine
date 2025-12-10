import type { Job } from 'bullmq';
import type {
  VideoProcessingJobData,
  VideoProcessingJobResult,
  ExtendVeoVideoJobData,
  ReplaceVeoAudioJobData,
  ExtendAndReplaceAudioJobData,
} from '../types';
import { VideoExtensionGenerator } from '@/services/veo/generators/videoExtensionGenerator';
import { downloadVideoFromUri } from '@/services/veo/server/videoDownloadService';
import { getAudioBlobFromStorage } from '@/services/veo/server/audioStorageService';
import { getVeoVideoRepository } from '@/services/storage/repositories/veoVideoRepository';
import type { VeoVideoExtensionConfig } from '@/services/veo/types';
import { updateJobProgress } from './shared/progressHelpers';
import { getVideoCache } from '@/services/veo/utils/videoCache';

/**
 * Process extend Veo video job
 */
async function processExtendVeoVideoJob(
  job: Job<ExtendVeoVideoJobData, VideoProcessingJobResult>
): Promise<VideoProcessingJobResult> {
  const { userId, input } = job.data;
  const { videoUri, extensionConfig, storyId, pageNumber } = input;

  try {
    updateJobProgress(job, 'extending', 10, 'Starting video extension...');

    const generator = new VideoExtensionGenerator();
    const extensionConfigTyped: VeoVideoExtensionConfig = {
      extensionSeconds: extensionConfig.extensionSeconds,
      prompt: extensionConfig.prompt,
      maxExtensions: extensionConfig.maxExtensions,
    };

    // Calculate how many extensions we need
    const extensionCount = Math.ceil(extensionConfig.extensionSeconds / 7);
    const prompts = Array(extensionCount).fill(extensionConfig.prompt || "Continue the video seamlessly");

    updateJobProgress(job, 'extending', 20, `Extending video (${extensionCount} extensions)...`);

    // Extend video
    const result = await generator.extendVideoMultiple(
      videoUri,
      prompts,
      extensionConfigTyped,
      undefined, // baseConfig
      {
        onProgress: (progress: number) => {
          updateJobProgress(
            job,
            'extending',
            20 + (progress * 0.6), // 20-80%
            `Extending video... ${Math.round(progress)}%`,
            undefined
          );
        }
      }
    );

    updateJobProgress(job, 'uploading', 85, 'Uploading extended video...');

    // Upload extended video
    const repository = getVeoVideoRepository();
    const videoUrl = await repository.uploadExtendedVeoVideo(
      result.videoBlob,
      storyId,
      userId,
      pageNumber
    );

    updateJobProgress(job, 'complete', 100, 'Video extension complete!');

    return {
      success: true,
      videoUrl,
      storyId,
      pageNumber,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('Extend video job failed:', error);

    return {
      success: false,
      error: errorMessage,
      storyId,
      pageNumber,
    };
  }
}

/**
 * Process replace Veo audio job
 * 
 * Note: Audio replacement requires WebCodecs which is only available client-side.
 * This job type should be handled client-side. This function returns an error
 * indicating that client-side processing is required.
 */
async function processReplaceVeoAudioJob(
  job: Job<ReplaceVeoAudioJobData, VideoProcessingJobResult>
): Promise<VideoProcessingJobResult> {
  const { userId, input } = job.data;
  const { storyId, pageNumber } = input;

  const errorMessage = 
    'Audio replacement jobs must be processed client-side using WebCodecs. ' +
    'Please use the client-side audio replacement action instead.';
  
  console.error('Replace audio job failed:', errorMessage);

  return {
    success: false,
    error: errorMessage,
    storyId,
    pageNumber,
  };
}

/**
 * Process extend and replace audio job (combined operation)
 * 
 * Note: Audio replacement requires WebCodecs which is only available client-side.
 * This job will extend the video server-side, but audio replacement must be done client-side.
 * The extended video URL is returned for client-side processing.
 */
async function processExtendAndReplaceAudioJob(
  job: Job<ExtendAndReplaceAudioJobData, VideoProcessingJobResult>
): Promise<VideoProcessingJobResult> {
  const { userId, input } = job.data;
  const { videoUri, extensionConfig, storyId, pageNumber } = input;

  try {
    updateJobProgress(job, 'extending', 5, 'Starting video extension...');

    // Step 1: Extend video (server-side)
    const generator = new VideoExtensionGenerator();
    const extensionConfigTyped: VeoVideoExtensionConfig = {
      extensionSeconds: extensionConfig.extensionSeconds,
      prompt: extensionConfig.prompt,
      maxExtensions: extensionConfig.maxExtensions,
    };

    const extensionCount = Math.ceil(extensionConfig.extensionSeconds / 7);
    const prompts = Array(extensionCount).fill(extensionConfig.prompt || "Continue the video seamlessly");

    updateJobProgress(job, 'extending', 10, `Extending video (${extensionCount} extensions)...`);

    const extensionResult = await generator.extendVideoMultiple(
      videoUri,
      prompts,
      extensionConfigTyped,
      undefined,
      {
        onProgress: (progress: number) => {
          updateJobProgress(
            job,
            'extending',
            10 + (progress * 0.4), // 10-50%
            `Extending video... ${Math.round(progress)}%`,
            undefined
          );
        }
      }
    );

    updateJobProgress(job, 'uploading', 55, 'Uploading extended video...');

    // Upload extended video (audio replacement will be done client-side)
    const repository = getVeoVideoRepository();
    const videoUrl = await repository.uploadExtendedVeoVideo(
      extensionResult.videoBlob,
      storyId,
      userId,
      pageNumber
    );

    // Cache the result
    const cache = getVideoCache();
    const cacheKey = cache.generateKey('processed-video', {
      videoUri: input.videoUri,
      audioId: input.audioId,
      extensionConfig: extensionConfigTyped,
    });
    cache.set(cacheKey, {
      videoUrl,
      videoUri: extensionResult.finalVideoUri || videoUrl,
    });

    updateJobProgress(job, 'complete', 100, 'Video extension complete. Audio replacement must be done client-side.');

    return {
      success: true,
      videoUrl,
      storyId,
      pageNumber,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('Extend and replace audio job failed:', error);

    return {
      success: false,
      error: errorMessage,
      storyId,
      pageNumber,
    };
  }
}

/**
 * Process video processing job
 * Routes to appropriate processor based on job type
 */
export async function processVideoProcessingJob(
  job: Job<VideoProcessingJobData, VideoProcessingJobResult>
): Promise<VideoProcessingJobResult> {
  const { type } = job.data;

  switch (type) {
    case 'extend-veo-video':
      return processExtendVeoVideoJob(job as Job<ExtendVeoVideoJobData, VideoProcessingJobResult>);
    
    case 'replace-veo-audio':
      return processReplaceVeoAudioJob(job as Job<ReplaceVeoAudioJobData, VideoProcessingJobResult>);
    
    case 'extend-and-replace-audio':
      return processExtendAndReplaceAudioJob(job as Job<ExtendAndReplaceAudioJobData, VideoProcessingJobResult>);
    
    default:
      const errorMessage = `Unknown job type: ${type}`;
      console.error(errorMessage);
      return {
        success: false,
        error: errorMessage,
      };
  }
}
