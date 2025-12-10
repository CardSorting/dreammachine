/**
 * Veo API mocks
 * Prevents costly Google Gemini Veo API calls during testing
 */

import { vi } from 'vitest';

export const mockVeoClient = {
  models: {
    generateVideos: vi.fn(),
  },
  operations: {
    getVideosOperation: vi.fn(),
  },
};

export const mockVeoOperationResponse = {
  name: 'operations/test-operation-123',
  done: false,
  metadata: {
    '@type': 'type.googleapis.com/google.genai.v1beta.GenerateVideosMetadata',
  },
};

export const mockVeoCompletedOperation = {
  name: 'operations/test-operation-123',
  done: true,
  response: {
    videos: [
      {
        uri: 'gs://test-bucket/test-video.mp4',
      },
    ],
  },
};

export const mockVeoClientInstance = {
  getClient: vi.fn(() => mockVeoClient),
  getApiKey: vi.fn(() => 'test-api-key'),
  generateVideos: vi.fn(),
  getOperation: vi.fn(),
  downloadVideo: vi.fn(),
};

// Mock at module level (Vitest hoisting)
vi.mock('@/services/veo/core/veoClient', () => ({
  VeoClient: vi.fn().mockImplementation(() => mockVeoClientInstance),
  getVeoClient: vi.fn(() => mockVeoClientInstance),
}));

vi.mock('@/services/veo/orchestration/videoGenerationOrchestrator', () => ({
  VideoGenerationOrchestrator: vi.fn(),
  getVideoGenerationOrchestrator: vi.fn(() => ({
    generateVideo: vi.fn().mockResolvedValue({
      success: true,
      videoUrl: 'https://test.com/video.mp4',
      videoUri: 'gs://test-bucket/video.mp4',
      cacheHit: false,
    }),
    generateBatch: vi.fn(),
    getInFlightRequest: vi.fn(),
  })),
  resetVideoGenerationOrchestrator: vi.fn(),
}));

export function setupVeoMocks() {
  // Setup default mock responses
  mockVeoClientInstance.generateVideos.mockResolvedValue(mockVeoOperationResponse);
  mockVeoClientInstance.getOperation.mockResolvedValue(mockVeoCompletedOperation);
  mockVeoClientInstance.downloadVideo.mockResolvedValue(
    new Blob(['mock video data'], { type: 'video/mp4' })
  );
}

export function resetVeoMocks() {
  mockVeoClientInstance.generateVideos.mockClear();
  mockVeoClientInstance.getOperation.mockClear();
  mockVeoClientInstance.downloadVideo.mockClear();
}
