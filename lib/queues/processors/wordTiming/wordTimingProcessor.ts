/**
 * Word Timing Processor
 * BullMQ processor function for word timing jobs
 * Thin adapter that delegates to WordTimingOrchestrator
 * 
 * @module lib/queues/processors/wordTiming/wordTimingProcessor
 */

import type { Job } from 'bullmq';
import type {
  WordTimingJobData,
  WordTimingJobResult,
} from '../../types';
import { WordTimingOrchestrator } from './wordTimingOrchestrator';
import { WordTimingProgressService } from './services/progressService';

/**
 * Process a word timing job
 * This is the entry point for BullMQ workers
 * 
 * @param job - BullMQ job containing word timing data
 * @returns Word timing result
 */
export async function wordTimingProcessor(
  job: Job<WordTimingJobData, WordTimingJobResult>
): Promise<WordTimingJobResult> {
  const { data: jobData } = job;

  const progressService = new WordTimingProgressService(job);

  // Create orchestrator with dependencies
  const orchestrator = new WordTimingOrchestrator(
    {}, // No dependencies needed currently
    progressService
  );

  // Execute the workflow
  return await orchestrator.execute(jobData);
}

