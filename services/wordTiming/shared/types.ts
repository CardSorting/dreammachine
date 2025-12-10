import { WordTiming } from '@/types';

/**
 * Result of audio transcription with word timings
 */
export interface AudioTranscriptionResult {
  transcript: string; // Full transcript text
  wordTimings: WordTiming[]; // Word-level timings with absolute timestamps
}

/**
 * Page segment with transcript and word timings
 */
export interface PageSegment {
  transcript: string;
  wordTimings: WordTiming[];
}
