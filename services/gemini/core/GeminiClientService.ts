/**
 * Gemini Client Service
 * Singleton Gemini API client for connection reuse
 * Similar to ReplicateClientService pattern
 */

import { GoogleGenAI } from '@google/genai';
import { getGeminiApiKey, GEMINI_CONFIG } from '../config';
import { GeminiApiKeyError } from '../errors';

// Singleton Gemini client instance
let geminiClient: GoogleGenAI | null = null;

/**
 * Get or create the shared Gemini client instance
 * Works in both client and server environments
 * Reuses connections for better performance
 * 
 * @returns Gemini client instance
 * @throws {GeminiApiKeyError} If API key is not found
 */
export function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    try {
      const apiKey = getGeminiApiKey();
      geminiClient = new GoogleGenAI({ apiKey });
    } catch (error) {
      throw new GeminiApiKeyError(
        'Failed to initialize Gemini client',
        error
      );
    }
  }

  return geminiClient;
}

/**
 * Reset the client (for testing or key updates)
 * Useful for testing or when API key changes
 */
export function resetGeminiClient(): void {
  geminiClient = null;
}

/**
 * Get Gemini model configuration
 */
export function getGeminiModelConfig() {
  return {
    model: GEMINI_CONFIG.MODEL,
    thinkingBudget: GEMINI_CONFIG.THINKING_BUDGET,
    responseMimeType: GEMINI_CONFIG.RESPONSE_MIME_TYPE,
  };
}
