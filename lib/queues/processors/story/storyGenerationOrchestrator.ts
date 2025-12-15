/**
 * Story Generation Orchestrator
 * Coordinates all services to handle story generation workflow
 * Follows the Orchestrator pattern for complex multi-step processes
 * 
 * @module lib/queues/processors/story/storyGenerationOrchestrator
 */

import type { Story } from '@/types';
import type {
  StoryGenerationJobData,
  StoryGenerationJobResult,
} from '../../types';
import type { IGeminiService } from '@/services/gemini/interfaces/IGeminiService';
import { type IStoryRepository } from './repositories/storyRepository';
import { StoryImageService } from './services/storyImageService';
import { StoryProgressService } from './services/progressService';
import { getStoryCacheService } from '@/lib/redis/services/StoryCacheService';
import { StoryCacheKeyGenerator } from '@/lib/redis/utils/StoryCacheKeyGenerator';
import { enqueueImage } from '../../queueService';
import { getStylePromptModifier } from '@/data/styles/registry';
import { extractErrorMessage } from '@/services/shared/errors/VideoGenerationErrors';
import { loggers } from '@/services/shared/logging/ImageGenerationLogger';
import { getStoryImageTracker } from '@/services/shared/tracking/StoryImageTracker';
import { warmCacheForStory } from '@/services/shared/cache/CacheWarmer';

const logger = loggers.storyGeneration;
const tracker = getStoryImageTracker();

/**
 * Dependencies for the orchestrator
 * All dependencies are required - no optional parameters for modern code
 */
export interface StoryGenerationDependencies {
  readonly geminiService: IGeminiService;
  readonly repository: IStoryRepository;
  readonly imageService: StoryImageService;
}

/**
 * Story Generation Orchestrator
 * Coordinates the entire story generation process
 */
export class StoryGenerationOrchestrator {
  constructor(
    private readonly dependencies: StoryGenerationDependencies,
    private readonly progressService: StoryProgressService
  ) {}

  /**
   * Execute the full story generation workflow
   * 
   * Flow:
   * 1. Validate input
   * 2. Generate story structure with Gemini
   * 3. Save to database
   * 4. Enqueue image generation jobs for all pages
   * 5. Return success result
   */
  async execute(jobData: StoryGenerationJobData): Promise<StoryGenerationJobResult> {
    const { userId, type, input } = jobData;
    const context = { userId, type };

    logger.info('Starting story generation workflow', context);

    try {
      // Stage 1: Validation
      this.progressService.validating();
      logger.debug('Validating input', context);

      // Stage 2: Generate story structure
      this.progressService.generating();
      logger.info('Generating story structure with Gemini', context);
      const generatedStory = await this.generateStoryStructure(jobData);
      logger.info('Story structure generated', { ...context, pageCount: generatedStory.pages.length });

      // Attach metadata
      this.attachMetadata(generatedStory, type, input);

      // Stage 3: Save to database
      this.progressService.generatingComplete();
      this.progressService.saving();
      logger.debug('Saving story to database', context);

      const storyId = await this.saveStory(generatedStory, userId);
      logger.info('Story saved to database', { ...context, storyId });

      // Stage 4: Enqueue image generation jobs for all pages
      this.progressService.saving();
      await this.enqueueImageGenerationJobs(generatedStory, storyId, userId, jobData.input.styleId);

      // Stage 5: Complete
      this.progressService.complete();
      logger.info('Story generation workflow completed', { ...context, storyId });

      return {
        success: true,
        story: generatedStory,
        storyId,
      };
    } catch (error) {
      const errorMessage = extractErrorMessage(error);
      logger.error('Story generation failed', error, context);

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Generate story structure based on input type
   * Uses discriminated union type narrowing - no type assertions needed
   * Implements Redis caching to avoid redundant API calls
   */
  private async generateStoryStructure(
    jobData: StoryGenerationJobData
  ): Promise<Story> {
    const cacheService = getStoryCacheService();
    
    switch (jobData.type) {
      case 'generate-story-text': {
        // Generate cache key
        const inputHash = StoryCacheKeyGenerator.hashTextInput(
          jobData.input.text,
          jobData.input.context
        );
        
        // Check cache first
        const cachedStory = await cacheService.get(inputHash, 'text');
        if (cachedStory) {
          logger.info('Cache hit for text story', { cacheKey: inputHash });
          return cachedStory;
        }
        
        // Cache miss - generate story
        logger.debug('Cache miss, generating story from text');
        const story = await this.dependencies.geminiService.generateFromText({
          text: jobData.input.text,
          context: jobData.input.context,
        });
        
        // Cache the result (non-blocking)
        cacheService.set(inputHash, 'text', story).catch((error) => {
          logger.warn('Failed to cache story', { cacheKey: inputHash });
        });
        
        return story;
      }

      case 'generate-story-audio': {
        // Generate cache key
        const inputHash = StoryCacheKeyGenerator.hashAudioInput(
          jobData.input.audioBase64,
          jobData.input.mimeType,
          jobData.input.context
        );
        
        // Check cache first
        const cachedStory = await cacheService.get(inputHash, 'audio');
        if (cachedStory) {
          logger.info('Cache hit for audio story', { cacheKey: inputHash });
          return cachedStory;
        }
        
        // Cache miss - generate story
        logger.debug('Cache miss, generating story from audio');
        const story = await this.dependencies.geminiService.generateFromAudio({
          audioBase64: jobData.input.audioBase64,
          mimeType: jobData.input.mimeType,
          context: jobData.input.context,
        });
        
        // Cache the result (non-blocking)
        cacheService.set(inputHash, 'audio', story).catch((error) => {
          logger.warn('Failed to cache story', { cacheKey: inputHash });
        });
        
        return story;
      }

      default: {
        // Exhaustiveness check - TypeScript will error if new job type is added
        const _exhaustive: never = jobData;
        const errorMessage = `Unknown job type: ${(_exhaustive as StoryGenerationJobData).type}`;
        throw new Error(errorMessage);
      }
    }
  }

  /**
   * Attach metadata to generated story
   */
  private attachMetadata(
    story: Story,
    type: StoryGenerationJobData['type'],
    input: StoryGenerationJobData['input']
  ): void {
    if (input.styleId) {
      story.styleId = input.styleId;
    }

    if (type === 'generate-story-audio' && 'audioId' in input && input.audioId) {
      story.audioId = input.audioId;
    }
  }

  /**
   * Save story to database
   * Videos don't have pages, so only the story record is created
   */
  private async saveStory(story: Story, userId: string): Promise<string> {
    try {
      const { storyId } = await this.dependencies.repository.createStory({
        userId,
        title: story.title,
        styleId: story.styleId,
        audioId: story.audioId,
      });

      story.id = storyId;
      return storyId;
    } catch (error) {
      logger.error('Failed to save story', error, { userId, title: story.title });
      throw error;
    }
  }


  /**
   * Enqueue image generation jobs for all story pages
   * This triggers the Replicate API to generate images for each page
   * 
   * Image generation jobs are processed asynchronously by the queue worker.
   * This method only enqueues the jobs; it does not wait for completion.
   * 
   * Performance optimizations:
   * - Cache warming: Checks which images are already cached and skips them
   * - Tracking: Uses StoryImageTracker for completion tracking
   * 
   * Finality: Use tracker.waitForCompletion(storyId) to wait for all images.
   */
  private async enqueueImageGenerationJobs(
    story: Story,
    storyId: string,
    userId: string,
    styleId?: string
  ): Promise<void> {
    const context = { storyId, pageCount: story.pages.length };

    try {
      // Build list of pages with image prompts
      const pagesWithPrompts = story.pages
        .map((page, pageIndex) => ({ pageIndex, imagePrompt: page.imagePrompt }))
        .filter(p => p.imagePrompt);
      
      if (pagesWithPrompts.length === 0) {
        logger.warn('No pages with image prompts found', context);
        return;
      }

      // Cache warming: Check which images are already cached
      const cacheStatus = await warmCacheForStory(
        storyId,
        pagesWithPrompts as Array<{ pageIndex: number; imagePrompt: string }>,
        'square' // Default format for story viewing
      );

      logger.info('Cache warming completed', {
        ...context,
        cachedCount: cacheStatus.cachedCount,
        uncachedCount: cacheStatus.uncachedCount,
      });

      // Only enqueue jobs for uncached images
      const uncachedPageIndices = new Set(cacheStatus.uncachedPages);
      
      // Initialize tracking only for uncached images
      if (uncachedPageIndices.size > 0) {
        await tracker.initializeTracking(storyId, uncachedPageIndices.size);
      } else {
        // All images already cached - mark as complete immediately
        logger.info('All images already cached, skipping job enqueuing', context);
        return;
      }

      // Get style modifier from styleId (use story.styleId as fallback)
      const effectiveStyleId = styleId || story.styleId;
      const styleModifier = getStylePromptModifier(effectiveStyleId);

      logger.info('Starting to enqueue image generation jobs', {
        ...context,
        styleId: effectiveStyleId || 'none',
        uncachedCount: uncachedPageIndices.size,
        skippedCachedCount: cacheStatus.cachedCount,
      });

      // Enqueue image generation jobs for uncached pages only
      const enqueuePromises: Promise<string>[] = [];
      let enqueuedCount = 0;

      for (let pageIndex = 0; pageIndex < story.pages.length; pageIndex++) {
        const page = story.pages[pageIndex];
        
        // Only enqueue if the page has an image prompt AND is not cached
        if (page.imagePrompt && uncachedPageIndices.has(pageIndex)) {
          enqueuedCount++;
          
          const jobPromise = enqueueImage({
            userId,
            storyId,
            pageIndex,
            imagePrompt: page.imagePrompt,
            styleModifier,
            format: 'square', // Default format for story viewing
            priority: 'medium',
          })
          .then((jobId) => {
            logger.debug('Image generation job enqueued', { storyId, pageIndex, jobId });
            return jobId;
          })
          .catch((error) => {
            // Log but don't fail - individual image generation failures shouldn't break story creation
            logger.error('Failed to enqueue image generation job', error, { storyId, pageIndex });
            return ''; // Return empty string to indicate failure
          });

          enqueuePromises.push(jobPromise);
        } else {
          logger.warn('Page has no imagePrompt, skipping', { storyId, pageIndex });
        }
      }

      if (enqueuedCount === 0) {
        logger.warn('No pages with image prompts found', context);
        return;
      }

      // Wait for all jobs to be enqueued (but don't wait for completion)
      logger.debug('Waiting for jobs to be enqueued', { ...context, jobCount: enqueuePromises.length });
      const jobIds = await Promise.allSettled(enqueuePromises);
      
      const successfulJobs = jobIds.filter(result => result.status === 'fulfilled' && result.value !== '').length;
      const failedJobs = jobIds.length - successfulJobs;
      
      logger.info('Image generation jobs enqueued', {
        ...context,
        successfulJobs,
        failedJobs,
        totalJobs: enqueuedCount,
      });
      
      if (failedJobs > 0) {
        // Log details of failed jobs
        jobIds.forEach((result, index) => {
          if (result.status === 'rejected' || (result.status === 'fulfilled' && result.value === '')) {
            logger.error('Job enqueue failed', 
              result.status === 'rejected' ? result.reason : new Error('Returned empty jobId'),
              { storyId, pageIndex: index }
            );
          }
        });
      }
    } catch (error) {
      // Log error but don't throw - image generation is not critical for story creation
      logger.error('Error in enqueueImageGenerationJobs', error, context);
    }
  }
}

