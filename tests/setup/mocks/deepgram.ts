/**
 * Deepgram API mocks
 * Prevents costly API calls during testing
 */

import { vi } from 'vitest';

// Mock at module level (Vitest hoisting)
vi.mock('@deepgram/sdk', () => {
  const mockDeepgramClient = {
    listen: {
      prerecorded: {
        transcribeFile: vi.fn(),
      },
    },
  };
  
  return {
    createClient: vi.fn(() => mockDeepgramClient),
    __mockDeepgramClient: mockDeepgramClient,
  };
});

// Get the mocked client instance
export const mockDeepgramClient = (() => {
  try {
    const module = require('@deepgram/sdk');
    return module.__mockDeepgramClient || {
      listen: {
        prerecorded: {
          transcribeFile: vi.fn(),
        },
      },
    };
  } catch {
    return {
      listen: {
        prerecorded: {
          transcribeFile: vi.fn(),
        },
      },
    };
  }
})();

export const mockDeepgramResponse = {
  result: {
    results: {
      channels: [
        {
          alternatives: [
            {
              transcript: 'This is a test transcript with word timings.',
              words: [
                { word: 'This', start: 0.0, end: 0.5, confidence: 0.99 },
                { word: 'is', start: 0.5, end: 0.8, confidence: 0.98 },
                { word: 'a', start: 0.8, end: 1.0, confidence: 0.97 },
                { word: 'test', start: 1.0, end: 1.5, confidence: 0.99 },
                { word: 'transcript', start: 1.5, end: 2.2, confidence: 0.96 },
                { word: 'with', start: 2.2, end: 2.5, confidence: 0.98 },
                { word: 'word', start: 2.5, end: 2.9, confidence: 0.97 },
                { word: 'timings.', start: 2.9, end: 3.5, confidence: 0.99 },
              ],
            },
          ],
        },
      ],
    },
  },
  error: null,
};

// Note: vi.mock() calls must be at the top level due to Vitest hoisting
// This function just sets up the mock responses
export function setupDeepgramMocks() {
  mockDeepgramClient.listen.prerecorded.transcribeFile.mockResolvedValue(
    mockDeepgramResponse
  );
}

export function resetDeepgramMocks() {
  mockDeepgramClient.listen.prerecorded.transcribeFile.mockClear();
}
