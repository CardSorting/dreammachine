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
import { StoryGenerationOrchestrator } from './story/storyGenerationOrchestrator';
import { StoryProgressService } from './story/services/progressService';
import { GeminiStoryService } from './story/services/geminiStoryService';
import { StoryRepository } from './story/repositories/storyRepository';
import { StoryImageService } from './story/services/storyImageService';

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
  const progressService = new StoryProgressService(job);
  
  // Create orchestrator with explicit dependencies
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.'
    );
  }

  const orchestrator = new StoryGenerationOrchestrator(
    {
      geminiService: new GeminiStoryService(apiKey),
      repository: new StoryRepository(),
      imageService: new StoryImageService(),
    },
    progressService
  );
  
  // Execute the full story generation workflow
  return await orchestrator.execute(job.data);
}

