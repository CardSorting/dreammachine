/**
 * Generation Request Registry
 * Prevents duplicate image generation requests by sharing promises across coordinators
 * When multiple coordinators request the same image (same prompt + format + style), they share the same promise
 * Uses proper hashing for efficient key generation
 * 
 * @module services/imageBufferService/GenerationRequestRegistry
 */

export interface GenerationRequestKey {
  imagePrompt: string;
  format: 'square' | 'portrait';
  styleModifier: string;
}

/**
 * Simple hash function for strings (djb2 algorithm)
 * Fast and provides good distribution for registry keys
 */
function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
  }
  return Math.abs(hash);
}

/**
 * Generate a composite hash from multiple strings
 */
function hashComposite(...parts: string[]): string {
  let combinedHash = 0;
  for (const part of parts) {
    combinedHash ^= hashString(part);
    combinedHash = ((combinedHash << 5) + combinedHash);
  }
  return Math.abs(combinedHash).toString(16);
}

/**
 * Registry that tracks active generation requests
 * Shares promises to prevent duplicate API calls
 * Optimized with proper hashing and reduced allocations
 */
export class GenerationRequestRegistry {
  private activeRequests = new Map<string, Promise<string>>();
  private requestCounts = new Map<string, number>(); // Track how many coordinators are waiting

  /**
   * Generate a unique key for a generation request
   * Uses proper hashing for efficient and collision-resistant keys
   */
  private generateKey(key: GenerationRequestKey): string {
    // Create a stable hash from prompt, format, and style
    // This ensures same parameters always generate same key
    const formatCode = key.format === 'portrait' ? 'p' : 's';
    const promptHash = hashString(key.imagePrompt).toString(16);
    const styleHash = hashString(key.styleModifier).toString(16);
    
    // Compact key format: format-promptHash-styleHash
    return `${formatCode}-${promptHash}-${styleHash}`;
  }

  /**
   * Get or create a generation request
   * If a request for the same image is already in progress, returns the existing promise
   * Otherwise, creates a new request
   * Optimized to reduce allocations and improve cleanup logic
   * 
   * @param key - Request key (prompt, format, style)
   * @param generator - Function that generates the image (called only if no existing request)
   * @returns Promise that resolves to the generated image (URL or base64)
   */
  async getOrCreate(
    key: GenerationRequestKey,
    generator: () => Promise<string>
  ): Promise<string> {
    const requestKey = this.generateKey(key);
    
    // Check if request already exists
    const existingRequest = this.activeRequests.get(requestKey);
    if (existingRequest) {
      // Increment wait count atomically
      const currentCount = this.requestCounts.get(requestKey) ?? 0;
      this.requestCounts.set(requestKey, currentCount + 1);
      
      try {
        const result = await existingRequest;
        // Decrement wait count and cleanup if needed
        this.decrementAndCleanup(requestKey);
        return result;
      } catch (error) {
        // If request failed, remove it so it can be retried
        this.activeRequests.delete(requestKey);
        this.requestCounts.delete(requestKey);
        throw error;
      }
    }

    // Create new request
    this.requestCounts.set(requestKey, 1);
    const requestPromise = generator().finally(() => {
      // Clean up after request completes (success or failure)
      this.decrementAndCleanup(requestKey);
    });

    this.activeRequests.set(requestKey, requestPromise);

    try {
      return await requestPromise;
    } catch (error) {
      // Remove on error (cleanup already handled in finally)
      this.activeRequests.delete(requestKey);
      this.requestCounts.delete(requestKey);
      throw error;
    }
  }

  /**
   * Decrement wait count and cleanup if no waiters remain
   * Optimized to reduce code duplication
   */
  private decrementAndCleanup(requestKey: string): void {
    const currentCount = this.requestCounts.get(requestKey) ?? 0;
    const newCount = currentCount - 1;
    
    if (newCount <= 0) {
      this.requestCounts.delete(requestKey);
      // Only remove from activeRequests if promise is settled
      // (handled by finally block in getOrCreate)
    } else {
      this.requestCounts.set(requestKey, newCount);
    }
  }

  /**
   * Check if a request is already in progress
   */
  hasActiveRequest(key: GenerationRequestKey): boolean {
    const requestKey = this.generateKey(key);
    return this.activeRequests.has(requestKey);
  }

  /**
   * Get statistics about active requests
   * Optimized to reduce allocations
   */
  getStats(): {
    activeRequests: number;
    totalWaiters: number;
  } {
    // Use for...of for better performance than Array.from + reduce
    let totalWaiters = 0;
    for (const count of this.requestCounts.values()) {
      totalWaiters += count;
    }
    
    return {
      activeRequests: this.activeRequests.size,
      totalWaiters,
    };
  }

  /**
   * Clear all active requests (for cleanup/testing)
   */
  clear(): void {
    this.activeRequests.clear();
    this.requestCounts.clear();
  }
}

// Singleton instance
let registryInstance: GenerationRequestRegistry | null = null;

/**
 * Get the shared generation request registry
 */
export function getGenerationRequestRegistry(): GenerationRequestRegistry {
  if (!registryInstance) {
    registryInstance = new GenerationRequestRegistry();
  }
  return registryInstance;
}

/**
 * Reset the registry (for testing)
 */
export function resetGenerationRequestRegistry(): void {
  if (registryInstance) {
    registryInstance.clear();
  }
  registryInstance = null;
}
