/**
 * Image Generation Queue Strategy
 * Type-safe operations for image generation queue
 * 
 * @module lib/queues/strategies/ImageQueueStrategy
 */

import type { ImageGenerationJobData, ImageGenerationJobResult } from '../types';
import { QUEUE_NAMES } from '../types';
import { BaseQueueStrategy } from './BaseQueueStrategy';
import type { JobsOptions } from 'bullmq';

/**
 * Image Generation Queue Strategy
 * Provides type-safe operations for image generation queue
 */
export class ImageQueueStrategy extends BaseQueueStrategy<
  ImageGenerationJobData,
  ImageGenerationJobResult
> {
  readonly queueName = QUEUE_NAMES.IMAGE_GENERATION;

  /**
   * Enqueue image generation job with priority mapping
   * 
   * @param data - Image generation job data
   * @param options - Job options
   * @returns Job ID
   */
  async enqueue(
    data: ImageGenerationJobData,
    options?: Partial<JobsOptions>
  ): Promise<string> {
    // Map priority to numeric value if provided
    const priorityMap: Record<'high' | 'medium' | 'low', number> = {
      high: 10,
      medium: 5,
      low: 1,
    };

    const priority = data.priority
      ? priorityMap[data.priority]
      : options?.priority || 5;

    // Merge priority into options
    const jobOptions: Partial<JobsOptions> = {
      ...options,
      priority,
    };

    return super.enqueue(data, jobOptions);
  }
}

/**
 * Get image queue strategy instance
 */
let imageStrategyInstance: ImageQueueStrategy | null = null;

export function getImageQueueStrategy(): ImageQueueStrategy {
  if (!imageStrategyInstance) {
    imageStrategyInstance = new ImageQueueStrategy();
  }
  return imageStrategyInstance;
}
