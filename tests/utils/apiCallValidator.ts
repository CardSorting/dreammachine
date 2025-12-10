/**
 * API Call Validator
 * Validates that no real API calls are made during tests
 */

import { vi } from 'vitest';

/**
 * Validates that no real API calls were made
 * Call this at the end of tests to ensure mocks are working
 */
export function validateNoRealApiCalls() {
  const errors: string[] = [];

  // Check if Deepgram client was called
  try {
    const deepgramModule = require('@deepgram/sdk');
    if (deepgramModule.createClient && !vi.isMockFunction(deepgramModule.createClient)) {
      errors.push('Deepgram createClient is not mocked');
    }
  } catch (e) {
    // Module might not be loaded, that's okay
  }

  // Check if Veo client was called
  try {
    const veoModule = require('@/services/veo/core/veoClient');
    if (veoModule.getVeoClient && !vi.isMockFunction(veoModule.getVeoClient)) {
      errors.push('Veo getVeoClient is not mocked');
    }
  } catch (e) {
    // Module might not be loaded, that's okay
  }

  // Check if Gemini image generation was called
  try {
    const geminiModule = require('@/services/geminiService');
    if (geminiModule.generatePageImage && !vi.isMockFunction(geminiModule.generatePageImage)) {
      errors.push('Gemini generatePageImage is not mocked');
    }
    if (geminiModule.generatePageImagePortrait && !vi.isMockFunction(geminiModule.generatePageImagePortrait)) {
      errors.push('Gemini generatePageImagePortrait is not mocked');
    }
  } catch (e) {
    // Module might not be loaded, that's okay
  }

  // Check if fetch was called (should be mocked)
  if (global.fetch && !vi.isMockFunction(global.fetch)) {
    errors.push('global.fetch is not mocked - real network calls may occur');
  }

  if (errors.length > 0) {
    throw new Error(
      `Real API calls detected! This will cause costly API expenses.\n${errors.join('\n')}`
    );
  }
}

/**
 * Setup API call monitoring
 * This will throw an error if any real API is called
 */
export function setupApiCallMonitoring() {
  // Monitor fetch calls
  const originalFetch = global.fetch;
  global.fetch = vi.fn().mockImplementation((...args: any[]) => {
    throw new Error(
      `Real fetch call detected! URL: ${args[0]}. All network calls must be mocked.`
    );
  }) as any;

  return () => {
    global.fetch = originalFetch;
  };
}
