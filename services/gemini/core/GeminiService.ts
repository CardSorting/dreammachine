/**
 * Gemini Service
 * Unified service for generating stories from text or audio
 * Uses music video generation mode
 */

import { getGeminiClient, getGeminiModelConfig } from './GeminiClientService';
import type {
  IGeminiService,
  TextStoryGenerationConfig,
  AudioStoryGenerationConfig,
} from '../interfaces';
import type { Story } from '@/types';
import { MUSIC_VIDEO_STORY_SCHEMA } from '../config/StorySchema';
import { MUSIC_VIDEO_SYSTEM_INSTRUCTION } from '../prompts/SystemInstructions';
import { MusicVideoPromptBuilder } from '../prompts/MusicVideoPromptBuilder';
import { GeminiResponseError } from '../errors';
// UsageTracker is server-only - use dynamic imports to avoid bundling in client code

export interface GeminiServiceOptions {
  /**
   * Require authentication (default: true)
   */
  requireAuth?: boolean;

  /**
   * Track usage in database (default: true)
   */
  trackUsage?: boolean;

  /**
   * Rate limit configuration
   */
  rateLimit?: {
    maxCalls: number;
    windowMinutes: number;
  };
}

/**
 * Gemini Service Implementation
 * Provides methods for generating stories from text or audio
 */
export class GeminiService implements IGeminiService {
  private readonly requireAuth: boolean;
  private readonly trackUsage: boolean;
  private readonly rateLimit?: {
    maxCalls: number;
    windowMinutes: number;
  };
  private readonly musicVideoPromptBuilder: MusicVideoPromptBuilder;

  constructor(options: GeminiServiceOptions = {}) {
    this.requireAuth = options.requireAuth ?? true;
    this.trackUsage = options.trackUsage ?? true;
    this.rateLimit = options.rateLimit;
    this.musicVideoPromptBuilder = new MusicVideoPromptBuilder();
  }

  /**
   * Generate story structure from text input
   */
  async generateFromText(
    config: TextStoryGenerationConfig
  ): Promise<Story> {
    // Verify authentication if required
    let userId: string | null = null;
    if (this.requireAuth) {
      // Use dynamic imports to avoid bundling both client and server auth code
      const user =
        typeof window !== 'undefined'
          ? await (await import('../auth/client')).verifyClientAuth()
          : await (await import('../auth/server')).verifyServerAuth();
      userId = user.id;

      // Check rate limit if configured (server-only, use dynamic import)
      // Use string concatenation to prevent static analysis of the import path
      if (this.rateLimit && typeof window === 'undefined') {
        const usageTrackerPath = '../auth/' + 'UsageTracker';
        const usageTracker = await import(usageTrackerPath);
        const exceeded = await usageTracker.isRateLimitExceeded(
          userId,
          this.rateLimit.maxCalls,
          this.rateLimit.windowMinutes,
          'text'
        );
        if (exceeded) {
          throw new Error(
            `Rate limit exceeded. Maximum ${this.rateLimit.maxCalls} calls per ${this.rateLimit.windowMinutes} minutes.`
          );
        }
      }
    }

    const ai = getGeminiClient();
    const modelConfig = getGeminiModelConfig();

    // Build prompt for music video generation
    const userPrompt = this.musicVideoPromptBuilder.buildTextPrompt(
      config.text,
      config.context
    );

    try {
      const response = await ai.models.generateContent({
        model: modelConfig.model,
        contents: userPrompt,
        config: {
          systemInstruction: MUSIC_VIDEO_SYSTEM_INSTRUCTION,
          responseMimeType: modelConfig.responseMimeType,
          responseSchema: MUSIC_VIDEO_STORY_SCHEMA,
          thinkingConfig: { thinkingBudget: modelConfig.thinkingBudget },
        },
      });

      const story = this.parseStoryResponse(response.text);

      // Track usage if enabled and user is authenticated (server-only, use dynamic import)
      // Use string concatenation to prevent static analysis of the import path
      if (this.trackUsage && userId && typeof window === 'undefined') {
        const usageTrackerPath = '../auth/' + 'UsageTracker';
        const usageTracker = await import(usageTrackerPath);
        await usageTracker.trackUsage('text', userId, usageTracker.extractMetadata(config));
      }

      return story;
    } catch (error) {
      throw new GeminiResponseError(
        'Failed to generate story from text',
        error
      );
    }
  }

  /**
   * Generate story structure from audio input
   */
  async generateFromAudio(
    config: AudioStoryGenerationConfig
  ): Promise<Story> {
    // Verify authentication if required
    let userId: string | null = null;
    if (this.requireAuth) {
      // Use dynamic imports to avoid bundling both client and server auth code
      const user =
        typeof window !== 'undefined'
          ? await (await import('../auth/client')).verifyClientAuth()
          : await (await import('../auth/server')).verifyServerAuth();
      userId = user.id;

      // Check rate limit if configured (server-only, use dynamic import)
      // Use string concatenation to prevent static analysis of the import path
      if (this.rateLimit && typeof window === 'undefined') {
        const usageTrackerPath = '../auth/' + 'UsageTracker';
        const usageTracker = await import(usageTrackerPath);
        const exceeded = await usageTracker.isRateLimitExceeded(
          userId,
          this.rateLimit.maxCalls,
          this.rateLimit.windowMinutes,
          'audio'
        );
        if (exceeded) {
          throw new Error(
            `Rate limit exceeded. Maximum ${this.rateLimit.maxCalls} calls per ${this.rateLimit.windowMinutes} minutes.`
          );
        }
      }
    }

    const ai = getGeminiClient();
    const modelConfig = getGeminiModelConfig();

    // Build prompt for music video generation
    const userPrompt = this.musicVideoPromptBuilder.buildAudioPrompt(
      config.context
    );

    try {
      const response = await ai.models.generateContent({
        model: modelConfig.model,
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
          systemInstruction: MUSIC_VIDEO_SYSTEM_INSTRUCTION,
          responseMimeType: modelConfig.responseMimeType,
          responseSchema: MUSIC_VIDEO_STORY_SCHEMA,
          thinkingConfig: { thinkingBudget: modelConfig.thinkingBudget },
        },
      });

      const story = this.parseStoryResponse(response.text);

      // Track usage if enabled and user is authenticated (server-only, use dynamic import)
      if (this.trackUsage && userId && typeof window === 'undefined') {
        const { trackUsage, extractMetadata } = await import('../auth/UsageTracker');
        await trackUsage('audio', userId, extractMetadata(config));
      }

      return story;
    } catch (error) {
      throw new GeminiResponseError(
        'Failed to generate story from audio',
        error
      );
    }
  }

  /**
   * Parse JSON response from Gemini into Story structure
   */
  private parseStoryResponse(text?: string): Story {
    if (!text) {
      throw new GeminiResponseError('No response from Gemini');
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
      throw new GeminiResponseError('Failed to parse story structure', e);
    }
  }
}
