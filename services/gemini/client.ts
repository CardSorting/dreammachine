/**
 * Gemini Service - Client-Safe Exports
 * Exports that can be safely used in client components
 * 
 * @module services/gemini/client
 */

// Configuration (client-safe)
export {
  GEMINI_CONFIG,
  getGeminiApiKey,
  checkApiKeyAvailability,
  openApiKeySelection,
} from './config/GeminiConfig';
export { MUSIC_VIDEO_STORY_SCHEMA } from './config/StorySchema';

// Prompts (client-safe)
export { MUSIC_VIDEO_SYSTEM_INSTRUCTION } from './prompts/SystemInstructions';
export { MusicVideoPromptBuilder } from './prompts/MusicVideoPromptBuilder';

// Auth - Client-safe exports only
export {
  verifyClientAuth,
  getClientUserId,
} from './auth/client/GeminiClientAuth';

// Errors (client-safe)
export {
  GeminiError,
  GeminiApiKeyError,
  GeminiAuthError,
  GeminiRateLimitError,
  GeminiResponseError,
  GeminiServiceError,
} from './errors/GeminiErrors';

// Interfaces (client-safe - types only)
export type {
  IGeminiService,
  TextStoryGenerationConfig,
  AudioStoryGenerationConfig,
} from './interfaces/IGeminiService';

// NOTE: GeminiService is NOT exported here because it uses server-only code.
// For client-side usage, create service instances through server actions or API routes.
