/**
 * Unified Image Generation Orchestrator
 * Consolidates all image generation orchestrators into a single implementation
 * Supports single and batch operations, server and client contexts
 * 
 * @module services/image-generation/core/UnifiedImageGenerationOrchestrator
 */

import type { Story } from '../../../types';
import type { IServerImageService, ImageGenerationParams as ServerImageGenerationParams } from '../server/interfaces';
import type { IClientImageService, ImageGenerationParams as ClientImageGenerationParams } from '../../imageBufferService/interfaces/IClientImageService';
import type { IUnifiedImageCache } from '../../imageBufferService/interfaces/IUnifiedImageCache';
import type { IProgressReporter } from '../../shared/progress/UnifiedProgressReporter';
import type { ImageFormat, ImageSourceResult } from '../../imageBufferService/types';
// Note: ImageGenerationJobResult is imported dynamically where needed to avoid bundling server-only code
import { CacheKeyGenerator } from '../../imageBufferService/CacheKeyGenerator';
import { isAborted, withTimeout } from '../../imageBufferService/core/ImageGenerationUtils';
import { getImageGenerationConfig } from '../../imageBufferService/config/ImageGenerationConfig';
import { NoOpProgressReporter } from '../../shared/progress/NoOpProgressReporter';
import { extractErrorMessage } from '../../shared/errors/VideoGenerationErrors';

/**
 * Statistics for batch image generation
 */
export interface ImageGenerationStats {
  total: number;
  successful: number;
  failed: number;
  failedPages: number[];
  jobIds?: string[]; // For queue-based generation
}

/**
 * Single image generation result
 */
export interface SingleImageResult {
  success: boolean;
  imageUrl?: string;
  imageBase64?: string;
  error?: string;
  jobId?: string; // For queue-based generation
}

/**
 * Unified image generation orchestrator
 * Handles all image generation contexts: queue, batch, and client-side
 */
export class UnifiedImageGenerationOrchestrator {
  private readonly generationConfig = getImageGenerationConfig();

  constructor(
    private readonly serverService?: IServerImageService,
    private readonly clientService?: IClientImageService,
    private readonly cache?: IUnifiedImageCache,
    private readonly progressReporter: IProgressReporter = new NoOpProgressReporter(),
    private readonly styleModifier: string = ''
  ) {
    // Validate that at least one service is provided
    if (!serverService && !clientService) {
      throw new Error('Either serverService or clientService must be provided');
    }
  }

  /**
   * Generate a single image
   * Used by queue processors and direct server calls
   * 
   * @param params - Image generation parameters
   * @param options - Generation options
   * @returns Generation result
   */
  async generateImage(
    params: {
      imagePrompt: string;
      styleModifier: string;
      format: ImageFormat;
      storyId?: string;
      pageIndex?: number;
    },
    options: {
      convertToBase64?: boolean;
      abortSignal?: AbortSignal;
    } = {}
  ): Promise<SingleImageResult> {
    if (isAborted(options.abortSignal)) {
      return { success: false, error: 'Operation aborted' };
    }

    this.progressReporter.update('generating', 0, 'Starting image generation...');

    try {
      let imageUrl: string;
      let imageBase64: string | undefined;
      let jobId: string | undefined;

      if (this.serverService) {
        // Server-side direct generation
        this.progressReporter.update('generating', 50, 'Generating image with Replicate API...');
        
        const serverParams: ServerImageGenerationParams = {
          imagePrompt: params.imagePrompt,
          styleModifier: params.styleModifier || this.styleModifier,
          format: params.format,
        };

        imageUrl = await this.serverService.generateImage(serverParams, {
          convertToBase64: options.convertToBase64 || false,
          storyId: params.storyId,
          pageIndex: params.pageIndex,
        });

        if (options.convertToBase64) {
          // If base64 is needed, use the method that returns both
          const result = await this.serverService.generateImageWithBothFormats(serverParams, {
            storyId: params.storyId,
            pageIndex: params.pageIndex,
          });
          imageUrl = result.imageUrl;
          imageBase64 = result.imageBase64;
        }
      } else if (this.clientService) {
        // Client-side queue-based generation
        this.progressReporter.update('generating', 30, 'Submitting image generation job...');
        
        if (!params.storyId || params.pageIndex === undefined) {
          throw new Error('storyId and pageIndex are required for client-side generation');
        }

        const clientParams: ClientImageGenerationParams = {
          storyId: params.storyId,
          pageIndex: params.pageIndex,
          imagePrompt: params.imagePrompt,
          styleModifier: params.styleModifier || this.styleModifier,
          format: params.format,
          priority: 'medium',
        };

        const result = await this.clientService.generateImage(clientParams, {
          abortSignal: options.abortSignal,
          waitForCompletion: true,
          timeout: this.generationConfig.generationTimeout,
        });

        imageUrl = result.imageUrl;
        imageBase64 = result.imageBase64;
        jobId = result.jobId;
      } else {
        throw new Error('No image service available');
      }

      this.progressReporter.update('processing', 75, 'Image generated successfully');
      this.progressReporter.complete('Image generation complete');

      return {
        success: true,
        imageUrl,
        imageBase64,
        jobId,
      };
    } catch (error) {
      const errorMessage = extractErrorMessage(error);
      this.progressReporter.error(errorMessage);
      
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Generate all images for a story in batch
   * Used by video generation flow
   * 
   * @param story - Story to generate images for
   * @param options - Generation options
   * @returns Generation statistics
   */
  async generateBatch(
    story: Story,
    options: {
      format?: ImageFormat;
      batchSize?: number;
      abortSignal?: AbortSignal;
      useQueue?: boolean; // Whether to use queue for batch (server-side only)
    } = {}
  ): Promise<ImageGenerationStats> {
    const totalPages = story.pages.length;
    const stats: ImageGenerationStats = {
      total: totalPages,
      successful: 0,
      failed: 0,
      failedPages: [],
      jobIds: [],
    };

    if (totalPages === 0) {
      return stats;
    }

    const format = options.format || 'portrait';
    const batchSize = options.batchSize || 6;
    const batches = Math.ceil(totalPages / batchSize);
    const useQueue = options.useQueue ?? false;

    this.progressReporter.update('generating', 0, 'Starting batch image generation...');

    // If using queue and server service, enqueue all jobs first
    // Only use queue on server-side (client components should never reach here)
    if (useQueue && this.serverService && typeof window === 'undefined') {
      try {
        return await this.generateBatchViaQueue(story, format, options.abortSignal);
      } catch (error) {
        // If queue import fails (e.g., in client bundle), fall back to direct generation
        if (error instanceof Error && error.message.includes('server-only')) {
          console.warn('Queue not available, falling back to direct generation');
          // Fall through to direct generation below
        } else {
          throw error;
        }
      }
    }

    // Otherwise, process in batches with direct calls
    for (let batchIndex = 0; batchIndex < batches; batchIndex++) {
      if (isAborted(options.abortSignal)) {
        throw new Error('Image generation aborted');
      }

      const batchStart = batchIndex * batchSize;
      const batchEnd = Math.min(batchStart + batchSize, totalPages);

      // Process batch in parallel
      const batchPromises = [];
      for (let i = batchStart; i < batchEnd; i++) {
        const page = story.pages[i];
        if (!page.imagePrompt) {
          stats.failed++;
          stats.failedPages.push(i);
          continue;
        }

        const promise = this.generateImageForPage(
          page,
          i,
          story.id,
          format,
          options.abortSignal
        ).then((result) => {
          if (result.success) {
            stats.successful++;
            if (result.jobId) {
              stats.jobIds?.push(result.jobId);
            }
          } else {
            stats.failed++;
            stats.failedPages.push(i);
          }
        }).catch((error) => {
          console.error(`Failed to generate image for page ${i}:`, error);
          stats.failed++;
          stats.failedPages.push(i);
        });

        batchPromises.push(promise);
      }

      // Wait for batch to complete
      await Promise.allSettled(batchPromises);

      // Update progress
      const progress = Math.round(((batchIndex + 1) / batches) * 100);
      this.progressReporter.update(
        'generating',
        progress,
        `Generating images... ${stats.successful}/${totalPages} complete`
      );
    }

    // Log final statistics
    if (stats.failed > 0) {
      console.warn(
        `Image generation completed with ${stats.failed} failures out of ${totalPages} pages. ` +
        `Failed pages: ${stats.failedPages.join(', ')}`
      );
    }

    this.progressReporter.complete(
      `Batch generation complete: ${stats.successful}/${totalPages} images generated`
    );

    return stats;
  }

  /**
   * Generate image and cache it (client-side)
   * Updates story object and all cache layers
   * 
   * @param page - Story page
   * @param index - Page index
   * @param storyId - Story ID
   * @param format - Image format
   * @param abortSignal - Optional abort signal
   * @returns Generated image source result or null if generation fails
   */
  async generateAndCache(
    page: Story['pages'][0],
    index: number,
    storyId: string,
    format: ImageFormat,
    abortSignal?: AbortSignal
  ): Promise<ImageSourceResult | null> {
    if (isAborted(abortSignal)) {
      return null;
    }

    if (!this.cache) {
      throw new Error('Cache service is required for generateAndCache');
    }

    if (!this.clientService) {
      throw new Error('Client service is required for generateAndCache');
    }

    const cacheKey = CacheKeyGenerator.generate({
      index,
      imagePrompt: page.imagePrompt,
      format,
    });

    try {
      // Check cache first
      const cached = await this.cache.get(cacheKey, storyId, index, format);
      if (cached) {
        this.updateStoryCache(page, format, cached);
        return {
          imageData: cached,
          format,
          wasGenerated: false,
          cacheKey,
        };
      }

      // Generate image using queue-based service
      const result = await withTimeout(
        this.clientService.generateImage(
          {
            storyId,
            pageIndex: index,
            imagePrompt: page.imagePrompt,
            styleModifier: this.styleModifier,
            format,
            priority: 'medium',
          },
          {
            abortSignal,
            waitForCompletion: true,
            timeout: this.generationConfig.generationTimeout,
          }
        ),
        this.generationConfig.generationTimeout,
        abortSignal
      );

      if (!result || !result.imageUrl) {
        return null;
      }

      const generatedUrl = result.imageUrl;

      // Write URL to all cache layers
      const promptHash = CacheKeyGenerator.hashPrompt(page.imagePrompt);
      await this.cache.set(cacheKey, generatedUrl, storyId, index, format, promptHash);

      // Update story object
      this.updateStoryCache(page, format, generatedUrl);

      return {
        imageData: generatedUrl,
        format,
        wasGenerated: true,
        cacheKey,
      };
    } catch (error) {
      if (isAborted(abortSignal)) {
        return null;
      }
      if (error instanceof Error && (error.message.includes('timeout') || error.message.includes('aborted'))) {
        console.warn(`Image generation ${error.message} for page ${index}`);
        return null;
      }
      console.error(`Failed to generate image for page ${index}`, error);
      return null;
    }
  }

  /**
   * Extract error message from unknown error type
   * Uses shared error extraction utility
   */
  private extractErrorMessage(error: unknown): string {
    return extractErrorMessage(error);
  }

  /**
   * Generate batch via queue (server-side only)
   * Enqueues all jobs and waits for completion
   */
  private async generateBatchViaQueue(
    story: Story,
    format: ImageFormat,
    abortSignal?: AbortSignal
  ): Promise<ImageGenerationStats> {
    // Ensure this only runs on the server
    if (typeof window !== 'undefined' || typeof process === 'undefined') {
      throw new Error('Queue-based image generation is only available on the server');
    }

    // Dynamic import to avoid bundling server-only code in client
    // Use string concatenation and runtime check to prevent static analysis
    let enqueueImage: any;
    let getStatus: any;
    
    try {
      // Only attempt import on server
      if (typeof window === 'undefined' && process.env.NEXT_RUNTIME === 'nodejs') {
        const queueService = await import('@/lib/queues/queueService');
        enqueueImage = queueService.enqueueImage;
        getStatus = queueService.getStatus;
      } else {
        throw new Error('Queue service not available in this context');
      }
    } catch (error) {
      throw new Error(`Failed to load queue service: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    const stats: ImageGenerationStats = {
      total: story.pages.length,
      successful: 0,
      failed: 0,
      failedPages: [],
      jobIds: [],
    };

    // Enqueue all jobs using unified service
    const jobPromises: Promise<string>[] = [];
    for (let i = 0; i < story.pages.length; i++) {
      const page = story.pages[i];
      if (!page.imagePrompt) {
        stats.failed++;
        stats.failedPages.push(i);
        continue;
      }

      if (isAborted(abortSignal)) {
        throw new Error('Image generation aborted');
      }

      // Use unified enqueueImage service (returns jobId directly)
      const jobPromise = enqueueImage({
        userId: '', // Will be set by queue processor if needed
        storyId: story.id || '',
        pageIndex: i,
        imagePrompt: page.imagePrompt,
        styleModifier: this.styleModifier,
        format,
        priority: 'medium',
      });

      jobPromises.push(jobPromise);
    }

    const jobResults = await Promise.allSettled(jobPromises);
    
    // Extract job IDs (enqueueImage returns jobId string directly)
    for (let i = 0; i < jobResults.length; i++) {
      const result = jobResults[i];
      if (result.status === 'fulfilled') {
        stats.jobIds?.push(result.value);
      } else {
        stats.failed++;
        stats.failedPages.push(i);
      }
    }

    // Poll for job completion
    const completedJobs = new Set<string>();
    let lastProgress = 0;

    while (completedJobs.size < (stats.jobIds?.length || 0)) {
      if (isAborted(abortSignal)) {
        throw new Error('Image generation aborted');
      }

      for (const jobId of stats.jobIds || []) {
        if (completedJobs.has(jobId)) continue;

        // Use unified getStatus function with queue name
        const status = await getStatus('image-generation', jobId);
        if (!status) continue;

        if (status.state === 'completed') {
          completedJobs.add(jobId);
          stats.successful++;
          
          // Update story page with image URL if available
          const jobIndex = stats.jobIds?.indexOf(jobId);
          if (jobIndex !== undefined && jobIndex >= 0 && status.result) {
            // Type assertion: getImageGenerationJobStatus returns result with imageUrl for image jobs
            const imageResult = status.result as { imageUrl?: string; imageBase64?: string; pageIndex?: number };
            const page = story.pages[jobIndex];
            if (page && imageResult.imageUrl) {
              if (format === 'portrait') {
                page.imageDataPortrait = imageResult.imageUrl;
              } else {
                page.imageData = imageResult.imageUrl;
              }
            }
          }
        } else if (status.state === 'failed') {
          completedJobs.add(jobId);
          stats.failed++;
          const jobIndex = stats.jobIds?.indexOf(jobId);
          if (jobIndex !== undefined && jobIndex >= 0) {
            stats.failedPages.push(jobIndex);
          }
        }
      }

      // Update progress
      const progress = Math.round((completedJobs.size / (stats.jobIds?.length || 1)) * 100);
      if (progress !== lastProgress) {
        this.progressReporter.update(
          'generating',
          progress,
          `Generating images via queue... ${completedJobs.size}/${stats.jobIds?.length} complete`
        );
        lastProgress = progress;
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    this.progressReporter.complete(
      `Batch generation complete: ${stats.successful}/${stats.total} images generated`
    );

    return stats;
  }

  /**
   * Generate image for a single page
   */
  private async generateImageForPage(
    page: Story['pages'][0],
    pageIndex: number,
    storyId: string | undefined,
    format: ImageFormat,
    signal?: AbortSignal
  ): Promise<SingleImageResult> {
    if (isAborted(signal)) {
      return { success: false, error: 'Operation aborted' };
    }

    const result = await this.generateImage(
      {
        imagePrompt: page.imagePrompt,
        styleModifier: this.styleModifier,
        format,
        storyId,
        pageIndex,
      },
      {
        convertToBase64: false,
        abortSignal: signal,
      }
    );

    if (result.success && result.imageUrl) {
      // Update page with generated image URL
      if (format === 'portrait') {
        page.imageDataPortrait = result.imageUrl;
      } else {
        page.imageData = result.imageUrl;
      }
    }

    return result;
  }

  /**
   * Update story object with generated image URL
   */
  private updateStoryCache(
    page: Story['pages'][0],
    format: ImageFormat,
    url: string
  ): void {
    if (format === 'portrait') {
      page.imageDataPortrait = url;
    } else {
      page.imageData = url;
    }
  }
}
