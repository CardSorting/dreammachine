/**
 * Story Image Generation Coordinator
 * Manages image generation for story viewing with priority-based queuing
 * Uses BullMQ queue for server-side processing
 */

import { Story } from '../../types';
import { getImageGenerationService } from './factories/ImageGenerationServiceFactory';
import { getImageGenerationConfig } from './config/ImageGenerationConfig';

export interface GenerationRequest {
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string;
  priority: 'high' | 'medium' | 'low';
  storyId: string;
  resolve: (value: string) => void;
  reject: (error: Error) => void;
  timestamp: number;
  jobId?: string; // Track job ID for cancellation
}

/**
 * Coordinates image generation for story viewing
 * Uses BullMQ queue with priority-based job submission
 */
export class StoryImageGenerationCoordinator {
  private requestQueue: GenerationRequest[] = [];
  private activeJobs = new Map<number, string>(); // Track active job IDs by page index
  private readonly generationService = getImageGenerationService();
  private readonly config = getImageGenerationConfig();
  private readonly prefetchWindow = 2; // Prefetch 2 pages ahead/behind

  /**
   * Request image generation with priority
   * Submits job to queue and waits for completion
   */
  async requestGeneration(
    pageIndex: number,
    imagePrompt: string,
    styleModifier: string,
    storyId: string,
    priority: 'high' | 'medium' | 'low' = 'medium'
  ): Promise<string> {
    // Check if already processing this page
    if (this.activeJobs.has(pageIndex)) {
      // Wait for existing job
      const existingJobId = this.activeJobs.get(pageIndex)!;
      try {
        const result = await this.generationService.waitForJob(existingJobId, {
          timeout: this.config.maxPollingDuration,
        });
        return result.imageUrl;
      } catch (error) {
        // If job failed, remove from active jobs and retry
        this.activeJobs.delete(pageIndex);
        return this.requestGeneration(pageIndex, imagePrompt, styleModifier, storyId, priority);
      }
    }

    try {
      // Submit job to queue
      const jobId = await this.generationService.submitGenerationJob(
        {
          storyId,
          pageIndex,
          imagePrompt,
          styleModifier,
          format: 'square', // UI always uses square format
          priority,
        },
        {
          waitForCompletion: false, // Submit only, don't wait
        }
      );

      // Track active job
      this.activeJobs.set(pageIndex, jobId);

      // Wait for job completion
      const result = await this.generationService.waitForJob(jobId, {
        timeout: this.config.maxPollingDuration,
      });

      // Remove from active jobs
      this.activeJobs.delete(pageIndex);

      return result.imageUrl;
    } catch (error) {
      // Remove from active jobs on error
      this.activeJobs.delete(pageIndex);
      throw error;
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
    const storyId = story.id || '';
    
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
      
      // Skip if already processing
      if (this.activeJobs.has(pageIndex)) continue;
      
      // Determine priority based on distance
      const priority: 'high' | 'medium' | 'low' = 
        Math.abs(offset) === 1 ? 'medium' : 'low';
      
      // Submit prefetch job (fire-and-forget, low priority)
      this.generationService.submitGenerationJob(
        {
          storyId,
          pageIndex,
          imagePrompt: page.imagePrompt,
          styleModifier,
          format: 'square',
          priority,
        },
        {
          waitForCompletion: false, // Don't wait for prefetch
        }
      ).then((jobId) => {
        // Track job but don't wait for it
        this.activeJobs.set(pageIndex, jobId);
        // Clean up after a delay (job will complete in background)
        setTimeout(() => {
          this.activeJobs.delete(pageIndex);
        }, 60000); // Remove after 1 minute
      }).catch(() => {
        // Silently fail prefetch requests
      });
    }
  }

  /**
   * Cancel all pending requests
   */
  async cancelAll(): Promise<void> {
    const cancelPromises = Array.from(this.activeJobs.values()).map(jobId =>
      this.generationService.cancelJob(jobId).catch(() => {
        // Silently fail individual cancellations
      })
    );
    await Promise.all(cancelPromises);
    this.activeJobs.clear();
    this.requestQueue = [];
  }

  /**
   * Get current queue status
   */
  getQueueStatus(): {
    activeJobs: number;
    queuedRequests: number;
  } {
    return {
      activeJobs: this.activeJobs.size,
      queuedRequests: this.requestQueue.length,
    };
  }

  /**
   * Get statistics (placeholder for compatibility)
   */
  getStats() {
    // Queue-based generation doesn't expose client-side rate limiter stats
    // Stats are available on the server-side queue
    return null;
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
