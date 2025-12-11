/**
 * Image Processor Module
 * Centralized exports for image generation functionality
 */

// Orchestrator
export { ImageGenerationOrchestrator } from './imageGenerationOrchestrator';
export type { ImageGenerationDependencies } from './imageGenerationOrchestrator';

// Processor
export { imageGenerationProcessor } from './imageGenerationProcessor';

// Services are now in services/image-generation/server
// This module only exports processor and orchestrator
