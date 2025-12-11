/**
 * Gemini Story Service
 * Handles all AI-related operations for story generation
 * Abstracts Gemini API client and provides clean interfaces
 */

import { GoogleGenAI } from '@google/genai';
import type { Story } from '@/types';
import {
  STORY_SCHEMA,
  PHANTOM_STORIES_SYSTEM_INSTRUCTION,
  GEMINI_CONFIG,
  SLIDE_COUNT_TARGETS,
} from '../config';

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
 * Gemini Story Service
 * Provides methods for generating stories from text or audio
 */
export class GeminiStoryService {
  private readonly ai: GoogleGenAI;

  constructor(apiKey?: string) {
    const key = apiKey || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!key) {
      throw new Error(
        'Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.'
      );
    }
    this.ai = new GoogleGenAI({ apiKey: key });
  }

  /**
   * Generate story structure from text input
   */
  async generateFromText(config: TextStoryGenerationConfig): Promise<Story> {
    const userPrompt = this.buildTextPrompt(config.text, config.context);

    const response = await this.ai.models.generateContent({
      model: GEMINI_CONFIG.MODEL,
      contents: userPrompt,
      config: {
        systemInstruction: PHANTOM_STORIES_SYSTEM_INSTRUCTION,
        responseMimeType: GEMINI_CONFIG.RESPONSE_MIME_TYPE,
        responseSchema: STORY_SCHEMA,
        thinkingConfig: { thinkingBudget: GEMINI_CONFIG.THINKING_BUDGET },
      },
    });

    return this.parseStoryResponse(response.text);
  }

  /**
   * Generate story structure from audio input
   */
  async generateFromAudio(config: AudioStoryGenerationConfig): Promise<Story> {
    const userPrompt = this.buildAudioPrompt(config.context);

    const response = await this.ai.models.generateContent({
      model: GEMINI_CONFIG.MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: config.mimeType,
              data: config.audioBase64,
            },
          },
          { text: userPrompt },
        ],
      },
      config: {
        systemInstruction: PHANTOM_STORIES_SYSTEM_INSTRUCTION,
        responseMimeType: GEMINI_CONFIG.RESPONSE_MIME_TYPE,
        responseSchema: STORY_SCHEMA,
        thinkingConfig: { thinkingBudget: GEMINI_CONFIG.THINKING_BUDGET },
      },
    });

    return this.parseStoryResponse(response.text);
  }

  /**
   * Build user prompt for text-based generation
   */
  private buildTextPrompt(text: string, context?: string): string {
    let prompt = `
Turn the following essay into Phantom Stories slides:
"${text}"
Please generate a comprehensive storyboard with many slides (aim for at least 1 slide per 1-2 sentences) to ensure the story is visually rich and fast-paced. Target a minimum of ${SLIDE_COUNT_TARGETS.MIN} slides and up to ${SLIDE_COUNT_TARGETS.MAX} slides for this content.
  `;

    if (context) {
      prompt += `\n\nIMPORTANT CONTEXT / SETTING / CHARACTER INFO:\n${context}\nEnsure these details are reflected in the image prompts.`;
    }

    return prompt;
  }

  /**
   * Build user prompt for audio-based generation
   */
  private buildAudioPrompt(context?: string): string {
    let prompt = `
Turn the following audio essay into Phantom Stories slides. 
Listen to the audio, extract the narrative beats, and apply the Phantom Stories mode rules.
Crucial: Estimate the precise 'startTime' in seconds (using fractional seconds e.g., 12.5) for each beat so we can sync playback perfectly.
IMPORTANT: Generate a high density of slides. Aim for a new slide every ${SLIDE_COUNT_TARGETS.AUDIO_INTERVAL_SECONDS.MIN}-${SLIDE_COUNT_TARGETS.AUDIO_INTERVAL_SECONDS.MAX} seconds to keep the visual engagement high throughout the audio track. Target a minimum of ${SLIDE_COUNT_TARGETS.MIN} slides and up to ${SLIDE_COUNT_TARGETS.MAX} slides to maximize the number of generated slides for a fluid experience.
`;

    if (context) {
      prompt += `\n\nIMPORTANT CONTEXT / SETTING / CHARACTER INFO:\n${context}\nEnsure these details are reflected in the image prompts.`;
    }

    return prompt;
  }

  /**
   * Parse JSON response from Gemini into Story structure
   */
  private parseStoryResponse(text?: string): Story {
    if (!text) {
      throw new Error('No response from Gemini.');
    }

    try {
      const data = JSON.parse(text);
      // Add page numbers
      const pagesWithNumbers = data.pages.map((p: any, index: number) => ({
        ...p,
        pageNumber: index + 1,
      }));
      return { title: data.title, pages: pagesWithNumbers };
    } catch (e) {
      console.error('Failed to parse JSON', e);
      throw new Error('Failed to parse story structure.');
    }
  }
}

/**
 * Factory function to create a GeminiStoryService instance
 */
export function createGeminiStoryService(apiKey?: string): GeminiStoryService {
  return new GeminiStoryService(apiKey);
}
