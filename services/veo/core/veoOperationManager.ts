/**
 * Veo operation polling and management
 * Centralized operation lifecycle management following DRY principles
 */

import { getVeoClient } from './veoClient';
import type { VeoOperation } from '../types';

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

  const client = getVeoClient();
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

    // Refresh operation status
    currentOperation = await client.getOperation(currentOperation);
  }

  throw new Error(`Video generation timed out after ${maxAttempts} attempts`);
}

/**
 * Poll an existing operation by name
 */
export async function pollOperationByName(
  operationName: string,
  options: PollOperationOptions = {}
): Promise<VeoOperation> {
  const client = getVeoClient();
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
  
  const client = getVeoClient();
  const videoBlob = await client.downloadVideo(videoUri);
  
  if (onProgress) onProgress(100);
  
  return videoBlob;
}
