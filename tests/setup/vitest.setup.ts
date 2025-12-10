/**
 * Vitest global setup file
 * Configures mocks and test environment before tests run
 */

import { vi } from 'vitest';
import { setupAllMocks } from './mocks';
import { setupFetchMock, validateTestEnvironment } from './mockValidation';

// Mock environment variables to prevent real API calls
process.env.NEXT_PUBLIC_GEMINI_API_KEY = 'test-gemini-key';
process.env.GEMINI_API_KEY = 'test-gemini-key';
process.env.DEEPGRAM_API_KEY = 'test-deepgram-key';

// Validate test environment
validateTestEnvironment();

// Setup fetch mock to prevent real network calls
setupFetchMock();

// Setup all mocks
setupAllMocks();

// Suppress console warnings/errors in tests unless needed
global.console = {
  ...console,
  warn: vi.fn(),
  error: vi.fn(),
};

// Mock document.fonts.ready
Object.defineProperty(document, 'fonts', {
  value: {
    ready: Promise.resolve(),
  },
  writable: true,
});
