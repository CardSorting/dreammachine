/**
 * Story Image Generation Coordinator
 * Manages image generation for story viewing with priority-based queuing
 * Prevents rate limiting by coordinating concurrent requests
 */

import { Story } from '../../types';
import { getReplicateRateLimiter, getRateLimiterStats } from './replicateRateLimiter';
import { getGenerationRequestRegistry, GenerationRequestKey } from './GenerationRequestRegistry';

export interface GenerationRequest {
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string;
  priority: 'high' | 'medium' | 'low';
  resolve: (value: string) => void;
  reject: (error: Error) => void;
  timestamp: number;
}

/**
 * Coordinates image generation for story viewing
 * Uses priority-based queuing to ensure visible pages generate first
 */
export class StoryImageGenerationCoordinator {
  private requestQueue: GenerationRequest[] = [];
  private processingQueue = false;
  private activeRequests = new Set<number>(); // Track active page indices
  private readonly maxConcurrent = 2; // Conservative for UI (lower than video export)
  private readonly prefetchWindow = 2; // Prefetch 2 pages ahead/behind

  /**
   * Request image generation with priority
   */
  async requestGeneration(
    pageIndex: number,
    imagePrompt: string,
    styleModifier: string,
    priority: 'high' | 'medium' | 'low' = 'medium'
  ): Promise<string> {
    // Check if already processing this page
    if (this.activeRequests.has(pageIndex)) {
      // Wait for existing request
      return new Promise((resolve, reject) => {
        const checkInterval = setInterval(() => {
          if (!this.activeRequests.has(pageIndex)) {
            clearInterval(checkInterval);
            // Request should be resolved by now, but if not, retry
            this.requestGeneration(pageIndex, imagePrompt, styleModifier, priority)
              .then(resolve)
              .catch(reject);
          }
        }, 100);
      });
    }

    return new Promise((resolve, reject) => {
      const request: GenerationRequest = {
        pageIndex,
        imagePrompt,
        styleModifier,
        priority,
        resolve,
        reject,
        timestamp: Date.now(),
      };

      // Insert based on priority
      this.insertRequestByPriority(request);
      
      // Start processing if not already
      if (!this.processingQueue) {
        this.processQueue();
      }
    });
  }

  /**
   * Insert request into queue based on priority
   */
  private insertRequestByPriority(request: GenerationRequest): void {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    
    // Find insertion point
    let insertIndex = this.requestQueue.length;
    for (let i = 0; i < this.requestQueue.length; i++) {
      if (priorityOrder[request.priority] < priorityOrder[this.requestQueue[i].priority]) {
        insertIndex = i;
        break;
      }
    }
    
    this.requestQueue.splice(insertIndex, 0, request);
  }

  /**
   * Process queued requests
   */
  private async processQueue(): Promise<void> {
    this.processingQueue = true;
    const rateLimiter = getReplicateRateLimiter();

    while (this.requestQueue.length > 0 || this.activeRequests.size > 0) {
      // Check if we can process more requests
      if (this.activeRequests.size < this.maxConcurrent && this.requestQueue.length > 0) {
        const request = this.requestQueue.shift();
        if (request) {
          this.activeRequests.add(request.pageIndex);
          
          // Process request asynchronously
          this.processRequest(request, rateLimiter).finally(() => {
            this.activeRequests.delete(request.pageIndex);
          });
        }
      } else {
        // Wait a bit before checking again
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }

    this.processingQueue = false;
  }

  /**
   * Process a single generation request
   */
  private async processRequest(
    request: GenerationRequest,
    rateLimiter: ReturnType<typeof getReplicateRateLimiter>
  ): Promise<void> {
    try {
      const registry = getGenerationRequestRegistry();
      const requestKey: GenerationRequestKey = {
        imagePrompt: request.imagePrompt,
        format: 'square', // UI always uses square format
        styleModifier: request.styleModifier,
      };

      // Use registry to deduplicate requests
      const imageData = await registry.getOrCreate(requestKey, async () => {
        // Acquire rate limiter token
        await rateLimiter.acquireToken();
        
        const startTime = Date.now();
        
        try {
          // Import here to avoid circular dependency
          const { generatePageImage } = await import('../geminiService');
          // Use URL by default for better performance (lazy base64 conversion)
          const result = await generatePageImage(
            request.imagePrompt,
            request.styleModifier,
            '1:1', // Square format for UI
            false // Don't convert to base64 - keep URL for performance
          );
          
          const responseTime = Date.now() - startTime;
          rateLimiter.releaseToken(responseTime, true);
          
          return result;
        } catch (error: any) {
          const responseTime = Date.now() - startTime;
          rateLimiter.releaseToken(responseTime, false);
          
          // Check if rate limit error
          const { isRateLimitError } = await import('./ReplicateRateLimitHandler');
          if (isRateLimitError(error)) {
            rateLimiter.handleRateLimitError();
            
            // Re-queue with lower priority
            if (request.priority !== 'low') {
              request.priority = request.priority === 'high' ? 'medium' : 'low';
              this.insertRequestByPriority(request);
              throw error; // Let registry handle cleanup
            }
          }
          
          throw error;
        }
      });

      request.resolve(imageData);
    } catch (error: any) {
      // Check for timeout (5 minute max wait)
      if (Date.now() - request.timestamp > 300000) {
        request.reject(new Error('Image generation request timed out'));
      } else {
        request.reject(error);
      }
    }
  }

  /**
   * Prefetch images for pages around the current page
   */
  prefetchAroundPage(
    story: Story,
    currentPageIndex: number,
    styleModifier: string
  ): void {
    const totalPages = story.pages.length;
    
    // Prefetch pages in window
    for (let offset = -this.prefetchWindow; offset <= this.prefetchWindow; offset++) {
      const pageIndex = currentPageIndex + offset;
      
      // Skip current page (should be high priority)
      if (offset === 0) continue;
      
      // Skip invalid indices
      if (pageIndex < 0 || pageIndex >= totalPages) continue;
      
      const page = story.pages[pageIndex];
      if (!page) continue;
      
      // Skip if already has image data
      if (page.imageData) continue;
      
      // Skip if already in queue or processing
      if (this.activeRequests.has(pageIndex)) continue;
      if (this.requestQueue.some(r => r.pageIndex === pageIndex)) continue;
      
      // Determine priority based on distance
      const priority: 'high' | 'medium' | 'low' = 
        Math.abs(offset) === 1 ? 'medium' : 'low';
      
      // Queue prefetch request
      this.requestGeneration(
        pageIndex,
        page.imagePrompt,
        styleModifier,
        priority
      ).catch(() => {
        // Silently fail prefetch requests
      });
    }
  }

  /**
   * Cancel all pending requests
   */
  cancelAll(): void {
    const error = new Error('Image generation cancelled');
    for (const request of this.requestQueue) {
      request.reject(error);
    }
    this.requestQueue = [];
  }

  /**
   * Get current queue status
   */
  getQueueStatus(): {
    queueLength: number;
    activeRequests: number;
    highPriority: number;
    mediumPriority: number;
    lowPriority: number;
  } {
    return {
      queueLength: this.requestQueue.length,
      activeRequests: this.activeRequests.size,
      highPriority: this.requestQueue.filter(r => r.priority === 'high').length,
      mediumPriority: this.requestQueue.filter(r => r.priority === 'medium').length,
      lowPriority: this.requestQueue.filter(r => r.priority === 'low').length,
    };
  }

  /**
   * Get rate limiter statistics
   */
  getStats() {
    return getRateLimiterStats();
  }
}

// Singleton instance for story viewing
let coordinatorInstance: StoryImageGenerationCoordinator | null = null;

/**
 * Get the shared story image generation coordinator
 */
export function getStoryImageGenerationCoordinator(): StoryImageGenerationCoordinator {
  if (!coordinatorInstance) {
    coordinatorInstance = new StoryImageGenerationCoordinator();
  }
  return coordinatorInstance;
}
