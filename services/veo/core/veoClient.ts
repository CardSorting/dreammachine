/**
 * Core Veo API client abstraction
 * Provides a clean interface to the Google GenAI Veo API
 */

import { GoogleGenAI } from "@google/genai";
import { getVeoModelName } from './veoConfig';
import type { VeoGenerateVideosParams, VeoOperationResponse } from '../types/api';

/**
 * Veo API client wrapper
 * Abstracts the GoogleGenAI client for better testability
 */
export class VeoClient {
  private ai: GoogleGenAI;

  constructor() {
    // Use project's API key
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "Gemini API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable."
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
    // Use project's API key
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("API key not found. Please set NEXT_PUBLIC_GEMINI_API_KEY environment variable.");
    }
    return apiKey;
  }

  /**
   * Generate videos using Veo API
   */
  async generateVideos(params: VeoGenerateVideosParams): Promise<VeoOperationResponse> {
    return this.ai.models.generateVideos({
      model: getVeoModelName(),
      ...params
    }) as Promise<VeoOperationResponse>;
  }

  /**
   * Get operation status
   * The SDK expects a GenerateVideosOperation with internal properties,
   * but we accept a plain object and cast it to satisfy the type system
   */
  async getOperation(operation: { name: string; done?: boolean }): Promise<VeoOperationResponse> {
    // Cast to any to bypass the internal _fromAPIResponse requirement
    // The SDK will work with just the name property at runtime
    return this.ai.operations.getVideosOperation({
      operation: operation as any
    }) as Promise<VeoOperationResponse>;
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
      const { VeoApiError } = await import('@/lib/veo/errors');
      throw new VeoApiError(
        `Failed to download video: ${response.statusText}`,
        response.status
      );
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
