/**
 * React hook for polling Veo operation status
 * Handles async video generation with polling
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { getVeoVideoClient } from '../client/veoVideoClient';

export interface UseVeoVideoPollingOptions {
  pollInterval?: number; // Polling interval in milliseconds (default: 10000)
  maxAttempts?: number; // Maximum polling attempts (default: 60)
  onComplete?: (videoUrl: string) => void;
  onError?: (error: string) => void;
  autoStart?: boolean; // Automatically start polling when operationName is set
}

export interface VeoVideoPollingState {
  isPolling: boolean;
  done: boolean;
  videoUrl: string | null;
  error: string | null;
  attempts: number;
}

export function useVeoVideoPolling(
  operationName: string | null,
  options: UseVeoVideoPollingOptions = {}
) {
  const {
    pollInterval = 10000,
    maxAttempts = 60,
    onComplete,
    onError,
    autoStart = true,
  } = options;

  const [state, setState] = useState<VeoVideoPollingState>({
    isPolling: false,
    done: false,
    videoUrl: null,
    error: null,
    attempts: 0,
  });

  const client = getVeoVideoClient();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  const poll = useCallback(async () => {
    if (!operationName) {
      return;
    }

    setState(prev => ({ ...prev, isPolling: true, error: null }));

    try {
      const result = await client.pollOperation(operationName);

      if (!isMountedRef.current) {
        return;
      }

      if (result.success) {
        if (result.done && result.videoUrl) {
          setState(prev => ({
            ...prev,
            isPolling: false,
            done: true,
            videoUrl: result.videoUrl || null,
          }));

          if (result.videoUrl && onComplete) {
            onComplete(result.videoUrl);
          }

          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        } else {
          setState(prev => ({
            ...prev,
            attempts: prev.attempts + 1,
          }));

          // Check if we've exceeded max attempts
          if (state.attempts >= maxAttempts) {
            const error = 'Polling exceeded maximum attempts';
            setState(prev => ({
              ...prev,
              isPolling: false,
              error,
            }));

            if (onError) {
              onError(error);
            }

            if (intervalRef.current) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
            }
          }
        }
      } else {
        const error = result.error || 'Unknown error occurred';
        setState(prev => ({
          ...prev,
          isPolling: false,
          error,
        }));

        if (onError) {
          onError(error);
        }

        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      }
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setState(prev => ({
        ...prev,
        isPolling: false,
        error: errorMessage,
      }));

      if (onError) {
        onError(errorMessage);
      }

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, [operationName, client, maxAttempts, onComplete, onError, state.attempts]);

  const startPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    // Poll immediately
    poll();

    // Then poll at intervals
    intervalRef.current = setInterval(() => {
      if (!state.done && state.attempts < maxAttempts) {
        poll();
      } else {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      }
    }, pollInterval);
  }, [poll, pollInterval, maxAttempts, state.done, state.attempts]);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setState(prev => ({ ...prev, isPolling: false }));
  }, []);

  const reset = useCallback(() => {
    stopPolling();
    setState({
      isPolling: false,
      done: false,
      videoUrl: null,
      error: null,
      attempts: 0,
    });
  }, [stopPolling]);

  // Auto-start polling when operationName is set
  useEffect(() => {
    if (autoStart && operationName && !state.done && !state.isPolling) {
      startPolling();
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [autoStart, operationName, state.done, state.isPolling, startPolling]);

  return {
    ...state,
    startPolling,
    stopPolling,
    reset,
    poll,
  };
}
