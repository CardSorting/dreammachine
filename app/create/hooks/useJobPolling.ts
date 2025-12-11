/**
 * Hook for polling job status
 * Separated from story generation logic for better separation of concerns
 */

import { useEffect, useRef, useCallback } from 'react';
import type { JobStatusResponse } from '@/lib/queues/types';
import type { Story } from '@/types';
import type { JobPollingOptions } from '../types';
import { POLLING_INTERVAL_MS } from '../constants';

export function useJobPolling({
  onProgress,
  onSuccess,
  onError,
}: JobPollingOptions = {}) {
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentJobIdRef = useRef<string | null>(null);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, []);

  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    currentJobIdRef.current = null;
  }, []);

  const pollJobStatus = useCallback(
    async (jobId: string) => {
      try {
        const response = await fetch(`/api/queue/status/${jobId}`);
        if (!response.ok) {
          throw new Error('Failed to fetch job status');
        }
        const status: JobStatusResponse = await response.json();

        // Update progress
        if (status.progress) {
          onProgress?.(
            status.progress.progress || 0,
            status.progress.message || ''
          );
        }

        // Handle completion
        if (status.state === 'completed' && status.result?.success && status.result.story) {
          stopPolling();
          onSuccess?.(status.result.story as Story);
          return;
        }

        // Handle failure
        if (status.state === 'failed' || (status.result && !status.result.success)) {
          stopPolling();
          onError?.(
            status.error || status.result?.error || 'Story generation failed'
          );
          return;
        }

        // Continue polling if job is still in progress
        if (status.state === 'waiting' || status.state === 'active' || status.state === 'delayed') {
          // Polling continues via interval
          return;
        }
      } catch (error) {
        console.error('Error polling job status:', error);
        // Don't stop polling on transient errors
      }
    },
    [onProgress, onSuccess, onError, stopPolling]
  );

  const startPolling = useCallback(
    (jobId: string) => {
      // Stop any existing polling
      stopPolling();

      currentJobIdRef.current = jobId;
      pollingIntervalRef.current = setInterval(() => {
        if (currentJobIdRef.current) {
          pollJobStatus(currentJobIdRef.current);
        }
      }, POLLING_INTERVAL_MS);

      // Initial poll
      pollJobStatus(jobId);
    },
    [pollJobStatus, stopPolling]
  );

  return {
    startPolling,
    stopPolling,
    currentJobId: currentJobIdRef.current,
  };
}
