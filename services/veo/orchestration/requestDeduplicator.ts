/**
 * Request deduplicator for video generation
 * Prevents duplicate API calls by sharing promises for identical requests
 * Coordinates with lock manager for better collision detection
 */

import type { GenerationRequest, GenerationResult, InFlightRequest } from './types';
import { generateCacheKey } from '@/lib/veo/utils/generationKeyUtils';
import { getGenerationStateManager } from '../services/generationStateManager';

/**
 * Request deduplicator
 * Manages in-flight requests and promise sharing
 */
export class RequestDeduplicator {
  private inFlightRequests = new Map<string, InFlightRequest>();
  private readonly requestTimeout: number; // Timeout in milliseconds
  private stateManager = getGenerationStateManager();

  constructor(requestTimeout: number = 30 * 60 * 1000) {
    // Default 30 minutes timeout
    this.requestTimeout = requestTimeout;
    
    // Clean up stale requests periodically
    this.startCleanupInterval();
  }

  /**
   * Get or create a request promise
   * Returns existing promise if request is in-flight, otherwise creates new one
   * Checks state manager for conflicts before allowing new requests
   */
  getOrCreateRequest(
    request: GenerationRequest,
    createPromise: () => Promise<GenerationResult>
  ): Promise<GenerationResult> {
    const cacheKey = generateCacheKey(request);
    
    // Check if request is already in-flight
    const existing = this.inFlightRequests.get(cacheKey);
    if (existing) {
      // Check if request has timed out
      const age = Date.now() - existing.startedAt;
      if (age < this.requestTimeout) {
        return existing.promise;
      } else {
        // Remove stale request
        this.inFlightRequests.delete(cacheKey);
      }
    }

    // Check for conflicts in state manager (page-level conflicts)
    const conflict = this.stateManager.checkConflict(request);
    if (conflict.hasConflict && conflict.conflictingOperation) {
      // Conflict detected - this prevents duplicate operations on same page
      // Return the existing operation's promise if we can track it
      // Otherwise, allow through as deduplication will handle it
      const existingOpPromise = this.findPromiseForConflict(conflict.conflictingOperation);
      if (existingOpPromise) {
        return existingOpPromise;
      }
    }
    
    // Create new request
    const promise = createPromise();
    const inFlightRequest: InFlightRequest = {
      promise,
      request,
      cacheKey,
      startedAt: Date.now(),
    };
    
    this.inFlightRequests.set(cacheKey, inFlightRequest);
    
    // Clean up when promise resolves or rejects
    promise
      .finally(() => {
        this.inFlightRequests.delete(cacheKey);
      })
      .catch(() => {
        // Ignore errors in cleanup
      });
    
    return promise;
  }

  /**
   * Try to find existing promise for conflicting operation
   * This helps coordinate between state manager and deduplicator
   */
  private findPromiseForConflict(conflictingOperation: import('./types').OperationTracking): Promise<GenerationResult> | null {
    // Try to find a matching in-flight request
    for (const inFlight of this.inFlightRequests.values()) {
      if (
        inFlight.request.storyId === conflictingOperation.request.storyId &&
        inFlight.request.pageNumber === conflictingOperation.request.pageNumber &&
        inFlight.request.type === conflictingOperation.request.type
      ) {
        return inFlight.promise;
      }
    }
    return null;
  }

  /**
   * Check if a request is in-flight
   */
  isInFlight(request: GenerationRequest): boolean {
    const cacheKey = generateCacheKey(request);
    const existing = this.inFlightRequests.get(cacheKey);
    
    if (!existing) {
      return false;
    }
    
    // Check if request has timed out
    const age = Date.now() - existing.startedAt;
    if (age >= this.requestTimeout) {
      this.inFlightRequests.delete(cacheKey);
      return false;
    }
    
    return true;
  }

  /**
   * Get in-flight request if exists
   */
  getInFlightRequest(request: GenerationRequest): Promise<GenerationResult> | null {
    const cacheKey = generateCacheKey(request);
    const existing = this.inFlightRequests.get(cacheKey);
    
    if (!existing) {
      return null;
    }
    
    // Check if request has timed out
    const age = Date.now() - existing.startedAt;
    if (age >= this.requestTimeout) {
      this.inFlightRequests.delete(cacheKey);
      return null;
    }
    
    return existing.promise;
  }

  /**
   * Remove a specific request from tracking
   */
  removeRequest(request: GenerationRequest): void {
    const cacheKey = generateCacheKey(request);
    this.inFlightRequests.delete(cacheKey);
  }

  /**
   * Get all in-flight requests
   */
  getInFlightRequests(): InFlightRequest[] {
    const now = Date.now();
    const valid: InFlightRequest[] = [];
    
    for (const [key, request] of this.inFlightRequests.entries()) {
      const age = now - request.startedAt;
      if (age < this.requestTimeout) {
        valid.push(request);
      } else {
        // Remove stale request
        this.inFlightRequests.delete(key);
      }
    }
    
    return valid;
  }

  /**
   * Clear all in-flight requests
   */
  clear(): void {
    this.inFlightRequests.clear();
  }

  /**
   * Get statistics
   */
  getStats(): {
    inFlight: number;
    requests: Array<{
      type: string;
      cacheKey: string;
      age: number;
    }>;
  } {
    const now = Date.now();
    const requests: Array<{
      type: string;
      cacheKey: string;
      age: number;
    }> = [];
    
    for (const [key, request] of this.inFlightRequests.entries()) {
      const age = now - request.startedAt;
      if (age < this.requestTimeout) {
        requests.push({
          type: request.request.type,
          cacheKey: key,
          age,
        });
      } else {
        this.inFlightRequests.delete(key);
      }
    }
    
    return {
      inFlight: requests.length,
      requests,
    };
  }

  /**
   * Start periodic cleanup of stale requests
   */
  private startCleanupInterval(): void {
    // Clean up every 5 minutes
    setInterval(() => {
      this.cleanupStaleRequests();
    }, 5 * 60 * 1000);
  }

  /**
   * Clean up stale requests
   */
  private cleanupStaleRequests(): void {
    const now = Date.now();
    const toRemove: string[] = [];
    
    for (const [key, request] of this.inFlightRequests.entries()) {
      const age = now - request.startedAt;
      if (age >= this.requestTimeout) {
        toRemove.push(key);
      }
    }
    
    for (const key of toRemove) {
      this.inFlightRequests.delete(key);
    }
  }
}

/**
 * Singleton instance
 */
let deduplicatorInstance: RequestDeduplicator | null = null;

/**
 * Get or create the request deduplicator instance
 */
export function getRequestDeduplicator(): RequestDeduplicator {
  if (!deduplicatorInstance) {
    const timeout = process.env.VEO_REQUEST_TIMEOUT_MS
      ? parseInt(process.env.VEO_REQUEST_TIMEOUT_MS, 10)
      : 30 * 60 * 1000; // 30 minutes default
    deduplicatorInstance = new RequestDeduplicator(timeout);
  }
  return deduplicatorInstance;
}

/**
 * Reset deduplicator instance (useful for testing)
 */
export function resetRequestDeduplicator(): void {
  deduplicatorInstance = null;
}
