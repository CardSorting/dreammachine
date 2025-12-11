/**
 * Story Generation Queue Strategy
 * Type-safe operations for story generation queue
 * 
 * @module lib/queues/strategies/StoryQueueStrategy
 */

import type { StoryGenerationJobData, StoryGenerationJobResult } from '../types';
import { QUEUE_NAMES } from '../types';
import { BaseQueueStrategy } from './BaseQueueStrategy';

/**
 * Story Generation Queue Strategy
 * Provides type-safe operations for story generation queue
 */
export class StoryQueueStrategy extends BaseQueueStrategy<
  StoryGenerationJobData,
  StoryGenerationJobResult
> {
  readonly queueName = QUEUE_NAMES.STORY_GENERATION;
}

/**
 * Get story queue strategy instance
 */
let storyStrategyInstance: StoryQueueStrategy | null = null;

export function getStoryQueueStrategy(): StoryQueueStrategy {
  if (!storyStrategyInstance) {
    storyStrategyInstance = new StoryQueueStrategy();
  }
  return storyStrategyInstance;
}
