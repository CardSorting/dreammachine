import { WordTiming } from '@/types';

/**
 * Standardized word timing response structure
 * Used across all word timing operations for consistency
 */
export interface WordTimingResponse {
  word: string;
  startTime: number;
  endTime: number;
  confidence?: number;
}

/**
 * Response type for extractWordTimingsAction
 */
export interface ExtractWordTimingsResult {
  success: boolean;
  transcript: string | null;
  wordTimings: WordTimingResponse[] | null;
  error: string | null;
}

/**
 * Page segment with transcript and word timings
 * Used in extractAndSplitTranscriptAction response
 */
export interface PageSegmentResponse {
  transcript: string;
  wordTimings: WordTimingResponse[];
}

/**
 * Response type for extractAndSplitTranscriptAction
 */
export interface ExtractAndSplitResult {
  success: boolean;
  pages: PageSegmentResponse[] | null;
  error: string | null;
}

/**
 * Response type for estimateWordTimingsAction
 */
export interface EstimateWordTimingsResult {
  success: boolean;
  wordTimings: WordTimingResponse[] | null;
  error: string | null;
}

/**
 * Base result type with success/error pattern
 */
export interface BaseActionResult<T> {
  success: boolean;
  data: T | null;
  error: string | null;
}
