/**
 * Generation Request Registry
 * Prevents duplicate image generation requests by sharing promises across coordinators
 * When multiple coordinators request the same image (same prompt + format + style), they share the same promise
 * 
 * @module services/imageBufferService/GenerationRequestRegistry
 */

export interface GenerationRequestKey {
  imagePrompt: string;
  format: 'square' | 'portrait';
  styleModifier: string;
}

/**
 * Registry that tracks active generation requests
 * Shares promises to prevent duplicate API calls
 */
export class GenerationRequestRegistry {
  private activeRequests = new Map<string, Promise<string>>();
  private requestCounts = new Map<string, number>(); // Track how many coordinators are waiting

  /**
   * Generate a unique key for a generation request
   */
  private generateKey(key: GenerationRequestKey): string {
    // Create a stable key from prompt, format, and style
    // Use a hash-like approach for efficiency
    const promptHash = key.imagePrompt.substring(0, 50).replace(/\s+/g, '_');
    return `${key.format}-${promptHash}-${key.styleModifier.substring(0, 20)}`;
  }

  /**
   * Get or create a generation request
   * If a request for the same image is already in progress, returns the existing promise
   * Otherwise, creates a new request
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
      // Increment wait count
      const count = this.requestCounts.get(requestKey) || 0;
      this.requestCounts.set(requestKey, count + 1);
      
      try {
        const result = await existingRequest;
        // Decrement wait count
        const newCount = (this.requestCounts.get(requestKey) || 1) - 1;
        if (newCount <= 0) {
          this.requestCounts.delete(requestKey);
        } else {
          this.requestCounts.set(requestKey, newCount);
        }
        return result;
      } catch (error) {
        // If request failed, remove it so it can be retried
        this.activeRequests.delete(requestKey);
        this.requestCounts.delete(requestKey);
        throw error;
      }
    }

    // Create new request
    const requestPromise = generator().finally(() => {
      // Clean up after request completes (success or failure)
      // Only remove if no one is waiting
      const count = this.requestCounts.get(requestKey) || 0;
      if (count <= 0) {
        this.activeRequests.delete(requestKey);
        this.requestCounts.delete(requestKey);
      }
    });

    this.activeRequests.set(requestKey, requestPromise);
    this.requestCounts.set(requestKey, 1);

    try {
      const result = await requestPromise;
      // Clean up
      const count = (this.requestCounts.get(requestKey) || 1) - 1;
      if (count <= 0) {
        this.activeRequests.delete(requestKey);
        this.requestCounts.delete(requestKey);
      } else {
        this.requestCounts.set(requestKey, count);
      }
      return result;
    } catch (error) {
      // Remove on error
      this.activeRequests.delete(requestKey);
      this.requestCounts.delete(requestKey);
      throw error;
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
   */
  getStats(): {
    activeRequests: number;
    totalWaiters: number;
  } {
    const totalWaiters = Array.from(this.requestCounts.values()).reduce((a, b) => a + b, 0);
    return {
      activeRequests: this.activeRequests.size,
      totalWaiters: totalWaiters,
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
