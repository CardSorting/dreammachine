/**
 * Word Timing Services - Main Entry Point
 * 
 * This module provides a clean API for word timing functionality.
 * All exports are organized by context (server, client, shared).
 */

// Server-side exports (server-only)
export { transcribeAudio } from './server/deepgramService';
export { transformDeepgramResponse } from './server/deepgramTransformer';

// Client-side exports (client-safe)
export { 
  estimateWordTimings, 
  getWordTimingsForPage,
  normalizeWordTimingsForPage,
  calculatePageDurationFromTimings
} from './client/wordTimingClient';

// Shared utilities (works in both contexts)
export {
  splitTranscriptByPages,
  calculatePageDurationFromTimings as calculateDuration
} from './shared/wordTimingUtils';

// Strategy pattern
export {
  createTimingStrategy,
  getWordTimingsWithStrategy,
  type TimingSourceStrategy,
  AudioExtractionStrategy,
  EstimationStrategy
} from './shared/timingStrategy';

// Types
export type { AudioTranscriptionResult, PageSegment } from './shared/types';
