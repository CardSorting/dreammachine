/**
 * Tests for useJobStatusQuery hook
 * Tests React Query integration for job status polling
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useJobStatusQuery } from '@/app/create/hooks/useJobStatusQuery';
import type { JobStatusResponse } from '@/lib/queues/types';

// Mock fetch
global.fetch = vi.fn();

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useJobStatusQuery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should fetch job status when jobId is provided', async () => {
    const mockJobStatus: JobStatusResponse = {
      id: 'test-job-id',
      state: 'active',
      progress: {
        stage: 'generating',
        progress: 50,
        message: 'Generating story...',
      },
    };

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockJobStatus,
    } as Response);

    const { result } = renderHook(
      () => useJobStatusQuery('test-job-id', { enabled: true }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockJobStatus);
    expect(fetch).toHaveBeenCalledWith('/api/queue/status/test-job-id');
  });

  it('should not fetch when jobId is null', () => {
    const { result } = renderHook(
      () => useJobStatusQuery(null, { enabled: true }),
      { wrapper: createWrapper() }
    );

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isFetching).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('should not fetch when enabled is false', () => {
    const { result } = renderHook(
      () => useJobStatusQuery('test-job-id', { enabled: false }),
      { wrapper: createWrapper() }
    );

    expect(result.current.isLoading).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('should handle completed job status', async () => {
    const mockCompletedJob: JobStatusResponse = {
      id: 'test-job-id',
      state: 'completed',
      result: {
        success: true,
        story: {
          id: 'story-id',
          title: 'Test Story',
          pages: [],
        } as any,
      },
    };

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockCompletedJob,
    } as Response);

    const onSuccess = vi.fn();
    const { result } = renderHook(
      () => useJobStatusQuery('test-job-id', { enabled: true, onSuccess }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(onSuccess).toHaveBeenCalledWith(mockCompletedJob);
    expect(result.current.data?.state).toBe('completed');
  });

  it('should handle failed job status', async () => {
    const mockFailedJob: JobStatusResponse = {
      id: 'test-job-id',
      state: 'failed',
      error: 'Job failed',
      result: {
        success: false,
        error: 'Job failed',
      },
    };

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockFailedJob,
    } as Response);

    const onError = vi.fn();
    const { result } = renderHook(
      () => useJobStatusQuery('test-job-id', { enabled: true, onError }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.state).toBe('failed');
  });

  it('should handle fetch errors', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('Network error'));

    const onError = vi.fn();
    const { result } = renderHook(
      () => useJobStatusQuery('test-job-id', { enabled: true, onError }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(onError).toHaveBeenCalled();
    expect(result.current.error).toBeDefined();
  });

  it('should handle 404 errors', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Job not found' }),
    } as Response);

    const { result } = renderHook(
      () => useJobStatusQuery('test-job-id', { enabled: true }),
      { wrapper: createWrapper() }
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
  });
});
