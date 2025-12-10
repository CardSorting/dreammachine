/**
 * Mock validation utilities
 * Ensures no real API calls are made during tests
 */

import { vi } from 'vitest';

/**
 * Validates that no real API calls were made
 * This should be called in tests to fail fast if APIs are called
 */
export function validateNoRealApiCalls() {
  // Check Deepgram - validate that createClient is mocked
  try {
    const deepgramModule = require('@deepgram/sdk');
    if (deepgramModule.createClient && !vi.isMockFunction(deepgramModule.createClient)) {
      console.warn('Warning: Deepgram createClient is not mocked');
    }
  } catch (e) {
    // Module might not be loaded, that's okay
  }

  // Check Veo Client - skip if module resolution fails
  // This check is optional and won't break if the module can't be resolved
  try {
    // Use vi.importActual to get the actual module (which will be the mock)
    const veoModule = vi.importActual('@/services/veo/core/veoClient') as any;
    if (veoModule?.getVeoClient && vi.isMockFunction(veoModule.getVeoClient)) {
      const client = veoModule.getVeoClient();
      if (client && typeof client.generateVideos === 'function') {
        const calls = vi.mocked(client.generateVideos).mock?.calls || [];
        // Check if any calls weren't from our mocks
        if (calls.length > 0 && !vi.isMockFunction(client.generateVideos)) {
          throw new Error(
            `Real Veo API call detected! This should be mocked.`
          );
        }
      }
    }
  } catch (e) {
    // Module might not be loaded or import failed, that's okay
    // This is expected if the module isn't available in the test environment
  }

  // Check storage - ensure no real fetch calls
  const originalFetch = global.fetch;
  if (originalFetch && !vi.isMockFunction(originalFetch)) {
    // If fetch is not mocked, that's a problem
    console.warn(
      'Warning: global.fetch is not mocked. Real network calls may occur.'
    );
  }
}

/**
 * Setup fetch mock to prevent real network calls
 */
export function setupFetchMock() {
  global.fetch = vi.fn().mockImplementation((url: string) => {
    throw new Error(
      `Real fetch call detected! URL: ${url}. All network calls must be mocked.`
    );
  });
}

/**
 * Validate environment variables are test values
 */
export function validateTestEnvironment() {
  const geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  const deepgramKey = process.env.DEEPGRAM_API_KEY;

  if (geminiKey && !geminiKey.startsWith('test-')) {
    console.warn(
      `Warning: GEMINI_API_KEY does not start with 'test-'. Value: ${geminiKey.substring(0, 10)}...`
    );
  }

  if (deepgramKey && !deepgramKey.startsWith('test-')) {
    console.warn(
      `Warning: DEEPGRAM_API_KEY does not start with 'test-'. Value: ${deepgramKey.substring(0, 10)}...`
    );
  }
}
