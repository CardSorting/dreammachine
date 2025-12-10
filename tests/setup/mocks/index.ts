/**
 * Centralized mock setup
 * Initializes all mocks for the test suite
 */

import { setupDeepgramMocks, resetDeepgramMocks } from './deepgram';
import { setupVeoMocks, resetVeoMocks } from './veo';
import { setupWebCodecsMocks, resetWebCodecsMocks } from './webcodecs';
import { setupStorageMocks, resetStorageMocks } from './storage';
import { setupServerActionMocks, resetServerActionMocks } from './serverActions';
import { setupCanvasRendererMocks, resetCanvasRendererMocks } from './canvasRenderer';
import { setupGeminiImageMocks, resetGeminiImageMocks } from './geminiImage';
import { setupResourceCacheMocks, resetResourceCacheMocks } from './resourceCache';
import { setupQueueApiMocks, resetQueueApiMocks } from './queueApi';

/**
 * Setup all mocks before tests
 */
export function setupAllMocks() {
  setupDeepgramMocks();
  setupVeoMocks();
  setupWebCodecsMocks();
  setupStorageMocks();
  setupServerActionMocks();
  setupCanvasRendererMocks();
  setupGeminiImageMocks();
  setupResourceCacheMocks();
  setupQueueApiMocks();
}

/**
 * Reset all mocks after tests
 */
export function resetAllMocks() {
  resetDeepgramMocks();
  resetVeoMocks();
  resetWebCodecsMocks();
  resetStorageMocks();
  resetServerActionMocks();
  resetCanvasRendererMocks();
  resetGeminiImageMocks();
  resetResourceCacheMocks();
  resetQueueApiMocks();
}

/**
 * Validate that no real API calls were made
 * This should be called in tests to ensure mocks are working
 */
export function validateNoRealApiCalls() {
  // This will be implemented in each test file to check specific mocks
  // The goal is to fail fast if any real API is called
}
