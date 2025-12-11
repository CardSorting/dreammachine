/**
 * Story Processor Module
 * Centralized exports for story generation functionality
 */

// Main processor (used by queue workers)
export { processStoryGenerationJob } from '../storyProcessor';

// Orchestrator (for advanced use cases)
export { createStoryGenerationOrchestrator, StoryGenerationOrchestrator } from './storyGenerationOrchestrator';

// Services
export { GeminiStoryService, createGeminiStoryService } from './services/geminiStoryService';
export { StoryImageService, createStoryImageService } from './services/storyImageService';
export { StoryProgressService, createStoryProgressService } from './services/progressService';

// Repositories
export { StoryRepository, createStoryRepository, type IStoryRepository } from './repositories/storyRepository';

// Configuration
export * from './config';
