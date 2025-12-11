/**
 * Gemini Service Interface
 * Defines the contract for Gemini service implementations
 */

import type { Story } from '@/types';

/**
 * Configuration for text-based story generation
 */
export interface TextStoryGenerationConfig {
  text: string;
  context?: string;
}

/**
 * Configuration for audio-based story generation
 */
export interface AudioStoryGenerationConfig {
  audioBase64: string;
  mimeType: string;
  context?: string;
}

/**
 * Gemini Service Interface
 * Provides methods for generating stories from text or audio
 */
export interface IGeminiService {
  /**
   * Generate story structure from text input
   */
  generateFromText(config: TextStoryGenerationConfig): Promise<Story>;

  /**
   * Generate story structure from audio input
   */
  generateFromAudio(config: AudioStoryGenerationConfig): Promise<Story>;
}
