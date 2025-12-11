/**
 * Story Processor
 * Main entry point for processing story generation jobs
 * 
 * This module acts as a thin adapter layer between the BullMQ job system
 * and the story generation orchestrator. It delegates all business logic
 * to specialized services following separation of concerns.
 */

import type { Job } from 'bullmq';
import type {
  StoryGenerationJobData,
  StoryGenerationJobResult,
} from '../types';
import { createStoryGenerationOrchestrator } from './story/storyGenerationOrchestrator';
import { createStoryProgressService } from './story/services/progressService';

/**
 * Process story generation job
 * 
 * This is the main processor function that handles story generation jobs.
 * It supports both text and audio input types.
 * 
 * The function delegates to the StoryGenerationOrchestrator which coordinates
 * all the necessary services (AI generation, database operations, image uploads).
 * 
 * @param job - BullMQ job containing story generation request
 * @returns Promise resolving to job result with success status and story data
 */
export async function processStoryGenerationJob(
  job: Job<StoryGenerationJobData, StoryGenerationJobResult>
): Promise<StoryGenerationJobResult> {
  // Create progress service for this job
  const progressService = createStoryProgressService(job);
  
  // Create orchestrator with default dependencies
  // Dependencies can be injected for testing via the factory function
  const orchestrator = createStoryGenerationOrchestrator(progressService);
  
  // Execute the full story generation workflow
  return await orchestrator.execute(job.data);
}

