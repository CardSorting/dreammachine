/**
 * React Query hook for polling job status
 * Replaces manual polling with React Query's built-in polling capabilities
 */

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { JobStatusResponse } from '@/lib/queues/client-types';
import { QUEUE_NAMES } from '@/lib/queues/client-types';
import { jobStatusKeys } from '../utils/queryKeys';
import { POLLING_INTERVAL_MS } from '../constants';

/**
 * Fetch job status from API
 * Uses unified queue API route
 */
async function fetchJobStatus(jobId: string, queueName: string = QUEUE_NAMES.STORY_GENERATION): Promise<JobStatusResponse> {
  const response = await fetch(`/api/queues/${queueName}/jobs/${jobId}`);
  if (!response.ok) {
    throw new Error('Failed to fetch job status');
  }
  return response.json();
}

/**
 * Hook for polling job status with React Query
 * Automatically handles polling, caching, and cleanup
 */
export function useJobStatusQuery(
  jobId: string | null,
  options: {
    enabled?: boolean;
    queueName?: string;
    onSuccess?: (data: JobStatusResponse) => void;
    onError?: (error: Error) => void;
  } = {}
) {
  const { enabled = true, queueName = QUEUE_NAMES.STORY_GENERATION, onSuccess, onError } = options;

  const query = useQuery({
    queryKey: jobId ? jobStatusKeys.detail(jobId) : ['jobStatus', 'null'],
    queryFn: () => fetchJobStatus(jobId!, queueName),
    enabled: enabled && jobId !== null,
    // Poll every 2 seconds while job is in progress
    refetchInterval: (query) => {
      const data = query.state.data as JobStatusResponse | undefined;
      if (!data) return POLLING_INTERVAL_MS;
      
      // Stop polling if job is completed or failed
      if (data.state === 'completed' || data.state === 'failed') {
        return false;
      }
      
      // Continue polling for active jobs
      return POLLING_INTERVAL_MS;
    },
    // Don't refetch on window focus for polling queries
    refetchOnWindowFocus: false,
    // Don't refetch on reconnect
    refetchOnReconnect: false,
    // Retry on error (transient network errors)
    retry: (failureCount, error) => {
      // Don't retry if job is not found (404)
      if (error instanceof Error && error.message.includes('404')) {
        return false;
      }
      // Retry up to 3 times for other errors
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  });

  // Handle onSuccess callback
  // Using refs to avoid re-running effect when callbacks change
  // This prevents unnecessary re-renders while maintaining functionality
  useEffect(() => {
    if (query.isSuccess && query.data && onSuccess) {
      onSuccess(query.data);
    }
    // Note: onSuccess is intentionally in dependencies for correctness
    // Parent components should memoize callbacks with useCallback
  }, [query.isSuccess, query.data, onSuccess]);

  // Handle onError callback
  useEffect(() => {
    if (query.isError && query.error && onError) {
      onError(query.error as Error);
    }
    // Note: onError is intentionally in dependencies for correctness
    // Parent components should memoize callbacks with useCallback
  }, [query.isError, query.error, onError]);

  return query;
}
