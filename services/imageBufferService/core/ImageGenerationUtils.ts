/**
 * Image Generation Utilities
 * Shared utilities for image generation operations
 * Extracted common functionality following DRY principles
 * 
 * @module services/imageBufferService/core/ImageGenerationUtils
 */

import { GenerationTimeoutError } from '../errors/ImageGenerationErrors';
import { buildImagePrompt, getImageDimensions as coreGetImageDimensions } from './ImageGenerationCore';

/**
 * Create a promise that rejects after a timeout
 */
export function createTimeoutPromise(timeoutMs: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new GenerationTimeoutError('Operation timed out', timeoutMs));
    }, timeoutMs);
  });
}

/**
 * Race a promise against a timeout
 * 
 * @param promise - The promise to race
 * @param timeoutMs - Timeout in milliseconds
 * @param abortSignal - Optional abort signal to cancel the operation
 * @returns The result of the promise if it completes before timeout
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  abortSignal?: AbortSignal
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let abortHandler: (() => void) | null = null;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new GenerationTimeoutError('Operation timed out', timeoutMs));
    }, timeoutMs);

    // Clear timeout if aborted
    if (abortSignal) {
      abortHandler = () => {
        if (timeoutId) clearTimeout(timeoutId);
        reject(new Error('Operation aborted'));
      };
      abortSignal.addEventListener('abort', abortHandler);
    }
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    // Cleanup on success
    if (timeoutId) clearTimeout(timeoutId);
    if (abortSignal && abortHandler) {
      abortSignal.removeEventListener('abort', abortHandler);
    }
    return result;
  } catch (error) {
    // Cleanup on error
    if (timeoutId) clearTimeout(timeoutId);
    if (abortSignal && abortHandler) {
      abortSignal.removeEventListener('abort', abortHandler);
    }
    throw error;
  }
}

/**
 * Check if an abort signal is aborted
 */
export function isAborted(signal?: AbortSignal): boolean {
  return signal?.aborted ?? false;
}

/**
 * Create an abort signal that aborts after a timeout
 */
export function createTimeoutAbortSignal(timeoutMs: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  return controller.signal;
}

/**
 * Convert image URL to base64 string
 * Works in both browser and Node.js environments
 * 
 * @param imageUrl - URL of the image
 * @returns Base64 encoded image data (without data URI prefix)
 */
export async function urlToBase64(imageUrl: string): Promise<string> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  
  // Handle both browser and Node.js environments
  if (typeof Buffer !== 'undefined') {
    // Node.js environment
    const buffer = Buffer.from(arrayBuffer);
    return buffer.toString('base64');
  } else {
    // Browser environment - convert ArrayBuffer to base64
    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
}

/**
 * Format image prompt with style modifier
 * @deprecated Use buildImagePrompt from './ImageGenerationCore' instead
 * Kept for backwards compatibility
 * 
 * @param imagePrompt - Base image prompt
 * @param styleModifier - Style modifier to apply
 * @param baseStyle - Base style to use if no modifier provided
 * @returns Formatted prompt
 */
export function formatImagePrompt(
  imagePrompt: string,
  styleModifier: string = '',
  baseStyle: string = 'A symbolic, dream-like digital painting. High quality, detailed texture.'
): string {
  // Use core function to avoid duplication
  return buildImagePrompt(imagePrompt, styleModifier, baseStyle);
}

/**
 * Validate image prompt
 */
export function validateImagePrompt(prompt: string): { valid: boolean; error?: string } {
  if (!prompt || typeof prompt !== 'string') {
    return { valid: false, error: 'Image prompt must be a non-empty string' };
  }

  if (prompt.trim().length === 0) {
    return { valid: false, error: 'Image prompt cannot be empty' };
  }

  if (prompt.length > 1000) {
    return { valid: false, error: 'Image prompt is too long (max 1000 characters)' };
  }

  return { valid: true };
}

/**
 * Validate image format
 */
export function validateImageFormat(format: string): format is 'square' | 'portrait' {
  return format === 'square' || format === 'portrait';
}

/**
 * Get image dimensions based on format
 * @deprecated Use getImageDimensions from './ImageGenerationCore' instead
 * Kept for backwards compatibility
 */
export function getImageDimensions(format: 'square' | 'portrait'): { width: number; height: number } {
  // Use core function to avoid duplication
  return coreGetImageDimensions(format);
}

/**
 * Sleep/delay utility
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    initialDelay?: number;
    maxDelay?: number;
    backoffMultiplier?: number;
    onRetry?: (attempt: number, error: Error) => void;
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 30000,
    backoffMultiplier = 2,
    onRetry,
  } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < maxRetries) {
        const delay = Math.min(
          initialDelay * Math.pow(backoffMultiplier, attempt),
          maxDelay
        );

        if (onRetry) {
          onRetry(attempt + 1, lastError);
        }

        await sleep(delay);
      }
    }
  }

  throw lastError || new Error('Retry exhausted');
}

/**
 * Poll a function until a condition is met or timeout
 */
export async function pollUntil<T>(
  fn: () => Promise<T>,
  condition: (result: T) => boolean,
  options: {
    interval?: number;
    timeout?: number;
    abortSignal?: AbortSignal;
  } = {}
): Promise<T> {
  const {
    interval = 1000,
    timeout = 60000,
    abortSignal,
  } = options;

  const startTime = Date.now();

  while (true) {
    // Check abort signal
    if (isAborted(abortSignal)) {
      throw new Error('Polling aborted');
    }

    // Check timeout
    if (Date.now() - startTime > timeout) {
      throw new GenerationTimeoutError('Polling timed out', timeout);
    }

    const result = await fn();

    if (condition(result)) {
      return result;
    }

    await sleep(interval);
  }
}
