/**
 * Gemini Story Service
 * Uses the unified Gemini service for queue processor
 */

import type { IGeminiService } from '@/services/gemini/interfaces';
import { getMusicVideoService } from '@/services/gemini';

/**
 * Gemini Story Service
 * Direct implementation using unified Gemini service
 */
export class GeminiStoryService implements IGeminiService {
  private readonly service: IGeminiService;

  constructor() {
    this.service = getMusicVideoService({
      requireAuth: false,
      trackUsage: true,
    });
  }

  /**
   * Generate story structure from text input
   */
  async generateFromText(config: Parameters<IGeminiService['generateFromText']>[0]) {
    return this.service.generateFromText(config);
  }

  /**
   * Generate story structure from audio input
   */
  async generateFromAudio(config: Parameters<IGeminiService['generateFromAudio']>[0]) {
    return this.service.generateFromAudio(config);
  }
}

