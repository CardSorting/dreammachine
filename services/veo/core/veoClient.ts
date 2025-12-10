/**
 * Core Veo API client abstraction
 * Provides a clean interface to the Google GenAI Veo API
 */

import { GoogleGenAI } from "@google/genai";
import { getVeoModelName } from './veoConfig';

/**
 * Veo API client wrapper
 * Abstracts the GoogleGenAI client for better testability
 */
export class VeoClient {
  private ai: GoogleGenAI;

  constructor() {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY or GEMINI_API_KEY environment variable."
      );
    }
    this.ai = new GoogleGenAI({ apiKey });
  }

  /**
   * Get the underlying GoogleGenAI client
   */
  getClient(): GoogleGenAI {
    return this.ai;
  }

  /**
   * Get the API key (for downloads)
   */
  getApiKey(): string {
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("API key not found");
    }
    return apiKey;
  }

  /**
   * Generate videos using Veo API
   */
  async generateVideos(params: {
    prompt: string;
    image?: { imageBytes: Uint8Array; mimeType: string };
    video?: { uri: string; videoBytes?: Uint8Array };
    lastFrame?: { imageBytes: Uint8Array; mimeType: string };
    referenceImages?: Array<{ image: { imageBytes: Uint8Array; mimeType: string }; referenceType: string }>;
    config: {
      aspectRatio?: string;
      resolution?: string;
      durationSeconds?: string;
      negativePrompt?: string;
      personGeneration?: string;
      numberOfVideos?: number;
    };
  }): Promise<any> {
    return this.ai.models.generateVideos({
      model: getVeoModelName(),
      ...params
    });
  }

  /**
   * Get operation status
   */
  async getOperation(operation: { name: string; done?: boolean }): Promise<any> {
    return this.ai.operations.getVideosOperation({
      operation
    });
  }

  /**
   * Download video from URI
   */
  async downloadVideo(videoUri: string): Promise<Blob> {
    const apiKey = this.getApiKey();
    
    const response = await fetch(videoUri, {
      headers: {
        'x-goog-api-key': apiKey
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to download video: ${response.statusText}`);
    }

    return response.blob();
  }
}

/**
 * Get or create a singleton Veo client instance
 */
let veoClientInstance: VeoClient | null = null;

export function getVeoClient(): VeoClient {
  if (!veoClientInstance) {
    veoClientInstance = new VeoClient();
  }
  return veoClientInstance;
}
