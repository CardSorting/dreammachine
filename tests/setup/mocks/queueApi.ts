/**
 * Queue API mocks
 * Mocks the queue status API endpoint to prevent real network calls
 */

import { vi } from 'vitest';
import type { JobStatusResponse } from '@/lib/queues/types';

// Mock job status responses
const mockJobStatuses = new Map<string, JobStatusResponse>();

// Create mock functions
export const mockGetJobStatus = vi.fn();

/**
 * Setup queue API mocks
 */
export function setupQueueApiMocks() {
  // Reset the mock
  mockGetJobStatus.mockClear();
  mockJobStatuses.clear();

  // Setup default mock implementation
  mockGetJobStatus.mockImplementation((jobId: string): JobStatusResponse | null => {
    // Return cached status if available
    if (mockJobStatuses.has(jobId)) {
      return mockJobStatuses.get(jobId)!;
    }

    // Return null for non-existent jobs (matches production behavior)
    return null;
  });

  // Mock fetch for queue API routes
  // This will be called after the base fetch mock is set up in vitest.setup.ts
  const queueApiFetchHandler = (url: string | URL, options?: RequestInit) => {
    const urlString = typeof url === 'string' ? url : url.toString();
    
    // Handle queue status API calls
    const queueStatusMatch = urlString.match(/\/api\/queue\/status\/([^\/]+)/);
    if (queueStatusMatch) {
      const jobId = queueStatusMatch[1];
      
      // Check authentication first (matches production behavior)
      const headers = options?.headers;
      let authHeader: string | null = null;
      
      if (headers instanceof Headers) {
        authHeader = headers.get('Authorization');
      } else if (headers && typeof headers === 'object') {
        authHeader = (headers as any)['Authorization'] || (headers as any)['authorization'] || null;
      }
      
      // In production, this would check for valid session
      // For tests, we'll allow it if auth header is present or if we're in test mode
      const isAuthenticated = authHeader || process.env.VITEST === 'true';

      if (!isAuthenticated) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: 'Authentication required' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }

      // Get job status after authentication check
      const status = mockGetJobStatus(jobId);

      if (!status) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: 'Job not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }

      // Return the job status
      return Promise.resolve(
        new Response(JSON.stringify(status), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }

    // For other URLs, throw error to indicate unmocked call
    throw new Error(`Unmocked fetch call to: ${urlString}. All network calls must be mocked.`);
  };

  // Override the fetch mock to include queue API handling
  // This works with the base fetch mock from mockValidation.ts
  const currentFetch = global.fetch as any;
  if (vi.isMockFunction(currentFetch)) {
    // If fetch is already mocked, enhance it to handle queue API calls
    currentFetch.mockImplementation(queueApiFetchHandler);
  } else {
    // Otherwise, create new mock
    global.fetch = vi.fn().mockImplementation(queueApiFetchHandler);
  }
}

/**
 * Reset queue API mocks
 */
export function resetQueueApiMocks() {
  mockGetJobStatus.mockClear();
  mockJobStatuses.clear();
}

/**
 * Set a mock job status for testing
 */
export function setMockJobStatus(jobId: string, status: JobStatusResponse) {
  mockJobStatuses.set(jobId, status);
}

/**
 * Get a mock job status
 */
export function getMockJobStatus(jobId: string): JobStatusResponse | undefined {
  return mockJobStatuses.get(jobId);
}

/**
 * Create a mock completed job status
 */
export function createMockCompletedJob(jobId: string, story?: any): JobStatusResponse {
  const status: JobStatusResponse = {
    id: jobId,
    state: 'completed',
    progress: {
      stage: 'complete',
      progress: 100,
      message: 'Job completed',
    },
    result: {
      success: true,
      story: story || {
        id: 'test-story-id',
        title: 'Test Story',
        pages: [],
      },
    },
    createdAt: Date.now() - 5000,
    processedAt: Date.now() - 3000,
    finishedAt: Date.now(),
  };
  
  setMockJobStatus(jobId, status);
  return status;
}

/**
 * Create a mock failed job status
 */
export function createMockFailedJob(jobId: string, error: string = 'Job failed'): JobStatusResponse {
  const status: JobStatusResponse = {
    id: jobId,
    state: 'failed',
    progress: {
      stage: 'validating',
      progress: 0,
      message: 'Job failed',
    },
    error,
    result: {
      success: false,
      error,
    },
    createdAt: Date.now() - 5000,
    processedAt: Date.now() - 3000,
    finishedAt: Date.now(),
  };
  
  setMockJobStatus(jobId, status);
  return status;
}

/**
 * Create a mock active job status
 */
export function createMockActiveJob(jobId: string, progress: number = 50): JobStatusResponse {
  const status: JobStatusResponse = {
    id: jobId,
    state: 'active',
    progress: {
      stage: 'generating',
      progress,
      message: `Processing... ${progress}%`,
    },
    createdAt: Date.now() - 2000,
    processedAt: Date.now() - 1000,
  };
  
  setMockJobStatus(jobId, status);
  return status;
}
