/**
 * Gemini Service - Public API
 * Main entry point for Gemini service functionality
 * 
 * @module services/gemini
 */

// Core service
export { GeminiService, type GeminiServiceOptions } from './core/GeminiService';
export { getGeminiClient, resetGeminiClient } from './core/GeminiClientService';

// Interfaces
export type {
  IGeminiService,
  TextStoryGenerationConfig,
  AudioStoryGenerationConfig,
} from './interfaces';

// Factories
export {
  GeminiServiceFactory,
  getMusicVideoService,
  createMusicVideoService,
} from './factories';

// Configuration
export {
  GEMINI_CONFIG,
  getGeminiApiKey,
  checkApiKeyAvailability,
  openApiKeySelection,
} from './config';
export { MUSIC_VIDEO_STORY_SCHEMA } from './config/StorySchema';

// Prompts
export { MUSIC_VIDEO_SYSTEM_INSTRUCTION } from './prompts/SystemInstructions';
export { MusicVideoPromptBuilder } from './prompts/MusicVideoPromptBuilder';

// Auth
export {
  verifyClientAuth,
  verifyServerAuth,
  getClientUserId,
  getServerUserId,
} from './auth/GeminiAuthService';
export {
  trackUsage,
  getUsageCount,
  isRateLimitExceeded,
  extractMetadata,
  type CallType,
  type UsageMetadata,
} from './auth/UsageTracker';

// Errors
export {
  GeminiError,
  GeminiApiKeyError,
  GeminiAuthError,
  GeminiRateLimitError,
  GeminiResponseError,
  GeminiServiceError,
} from './errors';
