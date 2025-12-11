/**
 * Configuration and constants for story generation
 * Uses unified Gemini service configuration
 */

// Re-export from unified Gemini service to avoid duplication
// Use client-safe exports to prevent server-only code from being bundled
export {
  MUSIC_VIDEO_STORY_SCHEMA as STORY_SCHEMA,
  MUSIC_VIDEO_SYSTEM_INSTRUCTION,
} from '@/services/gemini/client';
export { GEMINI_CONFIG } from '@/services/gemini/config';

/**
 * Job progress stage definitions
 */
export const PROGRESS_STAGES = {
  VALIDATING: { stage: 'validating' as const, progress: 10 },
  GENERATING: { stage: 'generating' as const, progress: 20 },
  GENERATING_COMPLETE: { stage: 'generating' as const, progress: 80 },
  SAVING: { stage: 'saving' as const, progress: 90 },
  COMPLETE: { stage: 'complete' as const, progress: 100 },
} as const;
