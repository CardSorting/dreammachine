/**
 * React hook for polling Veo operation status
 * Modern implementation using server actions with React 18+ patterns
 */

import { useState, useEffect, useCallback, useRef, useMemo, useTransition } from 'react';
import { pollVeoOperationAction } from '@/app/actions/veo';

export interface UseVeoVideoPollingOptions {
  pollInterval?: number; // Polling interval in milliseconds (default: 10000)
  maxAttempts?: number; // Maximum polling attempts (default: 60)
  onComplete?: (videoUrl: string) => void;
  onError?: (error: string) => void;
  autoStart?: boolean; // Automatically start polling when operationName is set
}

export type VeoVideoPollingState =
  | { status: 'idle' }
  | { status: 'polling'; attempts: number }
  | { status: 'success'; videoUrl: string }
  | { status: 'error'; error: string; attempts: number };

/**
 * Modern hook for polling Veo operation status
 * Uses discriminated unions for type-safe state management
 */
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

  const [state, setState] = useState<VeoVideoPollingState>({ status: 'idle' });
  const [isPending, startTransition] = useTransition();
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);
  const attemptsRef = useRef(0);
  const stateRef = useRef<VeoVideoPollingState>({ status: 'idle' });

  // Memoize options to prevent unnecessary re-renders
  const memoizedOptions = useMemo(() => options, [
    pollInterval,
    maxAttempts,
    onComplete,
    onError,
    autoStart,
  ]);

  // Sync state ref with state
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  /**
   * Poll operation status
   */
  const poll = useCallback(async () => {
    if (!operationName) {
      return;
    }

    if (!isMountedRef.current) {
      return;
    }

    startTransition(() => {
      const newState: VeoVideoPollingState = { status: 'polling', attempts: attemptsRef.current };
      setState(newState);
      stateRef.current = newState;
    });

    try {
      const result = await pollVeoOperationAction(operationName);

      if (!isMountedRef.current) {
        return;
      }

      if (result.success) {
        if (result.done && result.videoUrl) {
          // Operation complete
          startTransition(() => {
            const newState: VeoVideoPollingState = { status: 'success', videoUrl: result.videoUrl! };
            setState(newState);
            stateRef.current = newState;
          });

          if (result.videoUrl && memoizedOptions.onComplete) {
            memoizedOptions.onComplete(result.videoUrl);
          }

          // Stop polling
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        } else {
          // Still in progress, increment attempts
          attemptsRef.current += 1;

          // Check if we've exceeded max attempts
          if (attemptsRef.current >= maxAttempts) {
            const error = 'Polling exceeded maximum attempts';
            startTransition(() => {
              const newState: VeoVideoPollingState = { status: 'error', error, attempts: attemptsRef.current };
              setState(newState);
              stateRef.current = newState;
            });

            if (memoizedOptions.onError) {
              memoizedOptions.onError(error);
            }

            // Stop polling
            if (intervalRef.current) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
            }
          } else {
            // Update state with new attempt count
            startTransition(() => {
              const newState: VeoVideoPollingState = { status: 'polling', attempts: attemptsRef.current };
              setState(newState);
              stateRef.current = newState;
            });
          }
        }
      } else {
        // Error from API
        const error = result.error || 'Unknown error occurred';
        startTransition(() => {
          const newState: VeoVideoPollingState = { status: 'error', error, attempts: attemptsRef.current };
          setState(newState);
          stateRef.current = newState;
        });

        if (memoizedOptions.onError) {
          memoizedOptions.onError(error);
        }

        // Stop polling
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
      startTransition(() => {
        const newState: VeoVideoPollingState = { status: 'error', error: errorMessage, attempts: attemptsRef.current };
        setState(newState);
        stateRef.current = newState;
      });

      if (memoizedOptions.onError) {
        memoizedOptions.onError(errorMessage);
      }

      // Stop polling
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  }, [operationName, maxAttempts, memoizedOptions, startTransition]);

  /**
   * Start polling
   */
  const startPolling = useCallback(() => {
    if (!operationName) {
      return;
    }

    // Reset attempts
    attemptsRef.current = 0;

    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    // Poll immediately
    poll();

    // Then poll at intervals
    intervalRef.current = setInterval(() => {
      if (!isMountedRef.current) {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        return;
      }

      // Check if we should continue polling
      // Use refs to avoid stale closure issues
      if (attemptsRef.current >= maxAttempts) {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        return;
      }

      poll();
    }, pollInterval);
  }, [operationName, poll, pollInterval, maxAttempts]);

  /**
   * Stop polling
   */
  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    startTransition(() => {
      const newState: VeoVideoPollingState = { status: 'idle' };
      setState(newState);
      stateRef.current = newState;
    });
  }, [startTransition]);

  /**
   * Reset polling state
   */
  const reset = useCallback(() => {
    stopPolling();
    attemptsRef.current = 0;
    startTransition(() => {
      const newState: VeoVideoPollingState = { status: 'idle' };
      setState(newState);
      stateRef.current = newState;
    });
  }, [stopPolling, startTransition]);

  // Auto-start polling when operationName is set
  useEffect(() => {
    if (
      autoStart &&
      operationName &&
      state.status !== 'success' &&
      state.status !== 'error' &&
      state.status !== 'polling'
    ) {
      startPolling();
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [autoStart, operationName, state.status, startPolling]);

  // Computed values for backward compatibility
  const isPolling = state.status === 'polling' || isPending;
  const done = state.status === 'success';
  const videoUrl = state.status === 'success' ? state.videoUrl : null;
  const error = state.status === 'error' ? state.error : null;
  const attempts = state.status === 'polling' || state.status === 'error' 
    ? state.attempts 
    : 0;

  return {
    // Modern discriminated union state
    state,
    // Backward compatible properties
    isPolling,
    done,
    videoUrl,
    error,
    attempts,
    // Methods
    startPolling,
    stopPolling,
    reset,
    poll,
  };
}
