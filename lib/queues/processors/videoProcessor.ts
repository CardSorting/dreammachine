/**
 * Video Processing Job Processor
 * Thin adapter layer for BullMQ that delegates to the orchestrator
 * Modern implementation with explicit dependencies - no factory functions
 */

import type { Job } from 'bullmq';
import type {
  VideoProcessingJobData,
  VideoProcessingJobResult,
} from '../types';
import { VideoProcessingOrchestrator } from './video/videoProcessingOrchestrator';
import { VideoProgressService } from './video/services/progressService';
import { VideoExtensionService } from './video/services/videoExtensionService';
import { VideoUploadService } from './video/services/videoUploadService';
import { VideoCacheService } from './video/services/videoCacheService';
import { VideoExtensionGenerator } from '@/services/veo/generators/videoExtensionGenerator';
import { createVideoCoordinationService } from '@/services/video-coordination';

/**
 * Process video processing job
 * Routes to orchestrator which coordinates all services
 * All dependencies are explicitly created - no hidden defaults
 */
export async function processVideoProcessingJob(
  job: Job<VideoProcessingJobData, VideoProcessingJobResult>
): Promise<VideoProcessingJobResult> {
  // Create progress service for this job
  const progressService = new VideoProgressService(job);

  // Create coordination service for dependencies
  const coordination = createVideoCoordinationService();

  // Create services with explicit dependencies using coordination service
  const extensionService = new VideoExtensionService(
    new VideoExtensionGenerator()
  );
  const uploadService = new VideoUploadService(
    coordination.getVeoVideoRepository()
  );
  const cacheService = new VideoCacheService();

  // Create orchestrator with explicit dependencies
  const orchestrator = new VideoProcessingOrchestrator(
    {
      extensionService,
      uploadService,
      cacheService,
    },
    progressService
  );

  // Execute the workflow
  return orchestrator.execute(job.data);
}
