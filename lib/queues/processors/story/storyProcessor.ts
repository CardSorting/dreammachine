/**
 * Story Generation Processor
 * BullMQ processor function for story generation jobs
 * Thin adapter that delegates to StoryGenerationOrchestrator
 * 
 * @module lib/queues/processors/story/storyProcessor
 */

import type { Job } from 'bullmq';
import type {
  StoryGenerationJobData,
  StoryGenerationJobResult,
} from '../../types';
import { StoryGenerationOrchestrator } from './storyGenerationOrchestrator';
import { StoryRepository } from './repositories/storyRepository';
import { StoryImageService } from './services/storyImageService';
import { StoryProgressService } from './services/progressService';
import { GeminiServiceFactory } from '@/services/gemini/factories/GeminiServiceFactory';

/**
 * Process a story generation job
 * This is the entry point for BullMQ workers
 * 
 * @param job - BullMQ job containing story generation data
 * @returns Story generation result
 */
export async function storyProcessor(
  job: Job<StoryGenerationJobData, StoryGenerationJobResult>
): Promise<StoryGenerationJobResult> {
  const { data: jobData } = job;

  // Create queue-optimized service (no auth needed - userId in jobData)
  const geminiService = GeminiServiceFactory.create({
    requireAuth: false,  // Auth verified at enqueue time
    trackUsage: true,    // Track for analytics
  });

  const repository = new StoryRepository();
  const imageService = new StoryImageService();
  const progressService = new StoryProgressService(job);

  // Create orchestrator with dependencies
  const orchestrator = new StoryGenerationOrchestrator(
    {
      geminiService,
      repository,
      imageService,
    },
    progressService
  );

  // Execute the workflow
  return await orchestrator.execute(jobData);
}
