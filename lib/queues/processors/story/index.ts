/**
 * Story Processor Module
 * Centralized exports for story generation functionality
 */

// Main processor (used by queue workers)
export { processStoryGenerationJob } from '../storyProcessor';

// Orchestrator (for advanced use cases)
export { StoryGenerationOrchestrator } from './storyGenerationOrchestrator';
export type { StoryGenerationDependencies } from './storyGenerationOrchestrator';

// Services
export { GeminiStoryService } from './services/geminiStoryService';
export { StoryImageService } from './services/storyImageService';
export { StoryProgressService } from './services/progressService';

// Repositories
export { StoryRepository, type IStoryRepository } from './repositories/storyRepository';

// Configuration
export * from './config';
