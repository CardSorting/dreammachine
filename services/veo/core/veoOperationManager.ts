/**
 * Veo operation polling and management
 * Centralized operation lifecycle management following DRY principles
 */

import { createVideoCoordinationService } from '../../video-coordination';
import type { VeoOperation } from '../types';
import { retryWithBackoff } from '@/lib/veo/utils/retry';
import { getCircuitBreaker } from '@/lib/veo/utils/circuitBreaker';
import { VeoApiError, VeoTimeoutError } from '@/lib/veo/errors';

const POLL_INTERVAL_MS = 10000; // 10 seconds
const MAX_POLL_ATTEMPTS = 60; // 10 minutes max (60 * 10s)

export interface PollOperationOptions {
  onProgress?: (progress: number) => void;
  maxAttempts?: number;
  pollInterval?: number;
}

/**
 * Poll a Veo operation until it completes
 */
export async function pollOperation(
  operation: { name: string; done?: boolean },
  options: PollOperationOptions = {}
): Promise<VeoOperation> {
  const {
    onProgress,
    maxAttempts = MAX_POLL_ATTEMPTS,
    pollInterval = POLL_INTERVAL_MS
  } = options;

  const coordination = createVideoCoordinationService();
  const client = coordination.getVeoClient();
  const circuitBreaker = getCircuitBreaker('veo-api');
  let attempts = 0;
  let currentOperation = operation;

  while (attempts < maxAttempts) {
    if (currentOperation.done) {
      return currentOperation as VeoOperation;
    }

    // Report progress (0-90%, leaving 10% for download)
    if (onProgress) {
      const progress = Math.min(90, (attempts / maxAttempts) * 90);
      onProgress(progress);
    }

    attempts++;
    await new Promise((resolve) => setTimeout(resolve, pollInterval));

    // Refresh operation status with retry and circuit breaker
    try {
      currentOperation = await retryWithBackoff(
        () => circuitBreaker.execute(() => client.getOperation(currentOperation)),
        {
          maxAttempts: 3,
          initialDelay: 2000,
          retryable: (e) => {
            // Retry on network errors or 5xx errors
            if (e instanceof VeoApiError) {
              return e.retryable;
            }
            // Retry on timeout errors
            if (e instanceof VeoTimeoutError) {
              return true;
            }
            // Don't retry on validation errors or other non-retryable errors
            return false;
          },
        }
      );
    } catch (error) {
      // Convert to appropriate error type
      if (error instanceof Error) {
        if (error.message.includes('timed out')) {
          throw new VeoTimeoutError('Operation polling timed out', error);
        }
        if (error.message.includes('Circuit breaker')) {
          throw new VeoApiError('Service temporarily unavailable. Please try again later.', 503, error);
        }
        throw new VeoApiError(error.message, undefined, error);
      }
      throw error;
    }
  }

  throw new VeoTimeoutError(`Video generation timed out after ${maxAttempts} attempts`);
}

/**
 * Poll an existing operation by name
 */
export async function pollOperationByName(
  operationName: string,
  options: PollOperationOptions = {}
): Promise<VeoOperation> {
  const coordination = createVideoCoordinationService();
  const client = coordination.getVeoClient();
  const operation = { name: operationName, done: false };
  return pollOperation(operation, options);
}

/**
 * Wait for operation completion and extract video URI
 */
export async function waitForVideoUri(
  operation: { name: string; done?: boolean },
  options: PollOperationOptions = {}
): Promise<string> {
  const completedOperation = await pollOperation(operation, options);

  if (completedOperation.error) {
    throw new Error(`Video generation failed: ${completedOperation.error.message}`);
  }

  const videoUri = completedOperation.response?.generatedVideos?.[0]?.video?.uri;
  if (!videoUri) {
    throw new Error("Video generation completed but no video URI found");
  }

  return videoUri;
}

/**
 * Download video from completed operation
 */
export async function downloadVideoFromOperation(
  operation: VeoOperation,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  if (!operation.done) {
    throw new Error("Operation is not complete");
  }

  if (operation.error) {
    throw new Error(`Video generation failed: ${operation.error.message}`);
  }

  const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!videoUri) {
    throw new Error("No video URI found in operation response");
  }

  if (onProgress) onProgress(95);
  
  const coordination = createVideoCoordinationService();
  const client = coordination.getVeoClient();
  const circuitBreaker = getCircuitBreaker('veo-api');
  
  // Download with retry for transient failures
  const videoBlob = await retryWithBackoff(
    () => circuitBreaker.execute(() => client.downloadVideo(videoUri)),
    {
      maxAttempts: 3,
      initialDelay: 1000,
      retryable: (e) => {
        // Retry on network errors or 5xx errors
        return e instanceof VeoApiError && e.retryable;
      },
    }
  ) as Blob;
  
  if (onProgress) onProgress(100);
  
  return videoBlob;
}
