import { WordTiming } from '@/types';

/**
 * Word state in karaoke rendering
 */
export enum WordState {
  UPCOMING = 'upcoming',
  CURRENT = 'current',
  COMPLETED = 'completed',
}

/**
 * Word with its rendering state
 */
export interface WordWithState {
  word: string;
  index: number;
  state: WordState;
  timing: WordTiming;
}

/**
 * Line of words for karaoke rendering
 */
export type KaraokeLine = WordWithState[];

/**
 * Options for karaoke text rendering
 */
export interface KaraokeRenderOptions {
  currentTime: number; // Relative time within the page
  x: number; // X position (center point)
  y: number; // Y position (bottom anchor)
  maxWidth: number;
  lineHeight: number;
  config?: Partial<import('./config').KaraokeConfig>;
}

/**
 * Timing source strategy type
 */
export type TimingSource = 'audio' | 'estimation';

/**
 * Result of word timing extraction
 */
export interface WordTimingResult {
  wordTimings: WordTiming[];
  transcript?: string;
  source: TimingSource;
  confidence: number;
}
