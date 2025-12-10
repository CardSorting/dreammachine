/**
 * Server action mocks
 * Mocks all server actions to prevent network calls
 */

import { vi } from 'vitest';

export const mockExtractAndSplitTranscriptAction = vi.fn();
export const mockUploadStoryVideoAction = vi.fn();
export const mockAddHashtagsToStoryAction = vi.fn();

// Mock at module level (Vitest hoisting)
vi.mock('@/app/actions/wordTiming', () => ({
  extractWordTimingsAction: vi.fn().mockResolvedValue({
    success: true,
    transcript: 'Test transcript',
    wordTimings: [
      { word: 'Test', startTime: 0.0, endTime: 0.5, confidence: 0.99 },
      { word: 'transcript', startTime: 0.5, endTime: 1.5, confidence: 0.98 },
    ],
    error: null,
  }),
  extractAndSplitTranscriptAction: mockExtractAndSplitTranscriptAction,
}));

vi.mock('@/app/actions/videos', () => ({
  uploadStoryVideoAction: mockUploadStoryVideoAction,
  incrementVideoViewsAction: vi.fn().mockResolvedValue({
    success: true,
    error: null,
  }),
}));

vi.mock('@/app/actions/hashtags', () => ({
  addHashtagsToStoryAction: mockAddHashtagsToStoryAction,
}));

export function setupServerActionMocks() {
  // Setup default responses
  mockExtractAndSplitTranscriptAction.mockResolvedValue({
    success: true,
    pages: [
      {
        transcript: 'Page 1 transcript',
        wordTimings: [
          { word: 'Page', startTime: 0.0, endTime: 0.5, confidence: 0.99 },
          { word: '1', startTime: 0.5, endTime: 0.8, confidence: 0.98 },
          { word: 'transcript', startTime: 0.8, endTime: 1.5, confidence: 0.97 },
        ],
      },
    ],
    error: null,
  });

  mockUploadStoryVideoAction.mockResolvedValue({
    success: true,
    error: null,
  });

  mockAddHashtagsToStoryAction.mockResolvedValue({
    success: true,
    error: null,
  });
}

export function resetServerActionMocks() {
  mockExtractAndSplitTranscriptAction.mockClear();
  mockUploadStoryVideoAction.mockClear();
  mockAddHashtagsToStoryAction.mockClear();
}
