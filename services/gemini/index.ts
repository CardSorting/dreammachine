/**
 * Gemini Service - Public API
 * Main entry point for Gemini service functionality
 * 
 * ⚠️ IMPORTANT: 
 * - For client-safe exports (config, prompts, types), use '@/services/gemini/client'
 * - For server-only exports (GeminiService with usage tracking), use '@/services/gemini/server'
 * 
 * This index only exports client-safe utilities and types.
 * 
 * @module services/gemini
 */

// Client utilities (client-safe)
export { getGeminiClient, resetGeminiClient } from './core/GeminiClientService';

// Interfaces
export type {
  IGeminiService,
  TextStoryGenerationConfig,
  AudioStoryGenerationConfig,
} from './interfaces';

// Factories - class only, no convenience functions
export { GeminiServiceFactory } from './factories';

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

// Auth - Client-safe exports only
// For client-side authentication, use:
export {
  verifyClientAuth,
  getClientUserId,
} from './auth/client';

// For server-side authentication, import directly from:
// '@/services/gemini/auth/server' - contains verifyServerAuth, getServerUserId
// UsageTracker is server-only and should be imported directly from './auth/UsageTracker'
// Not exported here to prevent client-side bundling issues

// Errors
export {
  GeminiError,
  GeminiApiKeyError,
  GeminiAuthError,
  GeminiRateLimitError,
  GeminiResponseError,
  GeminiServiceError,
} from './errors';
