/**
 * Story Generation Orchestrator
 * Coordinates all services to handle story generation workflow
 * Follows the Orchestrator pattern for complex multi-step processes
 */

import type { Story } from '@/types';
import type {
  StoryGenerationJobData,
  StoryGenerationJobResult,
  GenerateStoryTextJobData,
  GenerateStoryAudioJobData,
} from '../../types';
import type { IGeminiService } from '@/services/gemini/interfaces';
import { StoryRepository, type IStoryRepository } from './repositories/storyRepository';
import { StoryImageService } from './services/storyImageService';
import { StoryProgressService } from './services/progressService';
import { getStoryCacheService } from '@/lib/redis/services';
import { StoryCacheKeyGenerator } from '@/lib/redis/utils/StoryCacheKeyGenerator';
import { enqueueImage } from '../../queueService';
import { getStylePromptModifier } from '@/data/styles/registry';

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
   */
  async execute(jobData: StoryGenerationJobData): Promise<StoryGenerationJobResult> {
    const { userId, type, input } = jobData;

    try {
      // Stage 1: Validation
      this.progressService.validating();

      // Stage 2: Generate story structure
      this.progressService.generating();
      const generatedStory = await this.generateStoryStructure(jobData);

      // Attach metadata
      this.attachMetadata(generatedStory, type, input);

      // Stage 3: Save to database
      this.progressService.generatingComplete();
      this.progressService.saving();

      const storyId = await this.saveStory(generatedStory, userId);

      // Stage 4: Enqueue image generation jobs for all pages
      this.progressService.saving();
      await this.enqueueImageGenerationJobs(generatedStory, storyId, userId, jobData.input.styleId);

      // Stage 5: Complete
      this.progressService.complete();

      return {
        success: true,
        story: generatedStory,
        storyId,
      };
    } catch (error) {
      const errorMessage = this.extractErrorMessage(error);
      console.error('Story generation failed:', error);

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
          return cachedStory;
        }
        
        // Cache miss - generate story
        const story = await this.dependencies.geminiService.generateFromText({
          text: jobData.input.text,
          context: jobData.input.context,
        });
        
        // Cache the result (non-blocking)
        cacheService.set(inputHash, 'text', story).catch((error) => {
          console.error('Failed to cache story:', error);
          // Don't throw - caching is optional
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
          return cachedStory;
        }
        
        // Cache miss - generate story
        const story = await this.dependencies.geminiService.generateFromAudio({
          audioBase64: jobData.input.audioBase64,
          mimeType: jobData.input.mimeType,
          context: jobData.input.context,
        });
        
        // Cache the result (non-blocking)
        cacheService.set(inputHash, 'audio', story).catch((error) => {
          console.error('Failed to cache story:', error);
          // Don't throw - caching is optional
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
      console.error('Failed to save story:', error);
      throw error;
    }
  }


  /**
   * Enqueue image generation jobs for all story pages
   * This triggers the Replicate API to generate images for each page
   */
  private async enqueueImageGenerationJobs(
    story: Story,
    storyId: string,
    userId: string,
    styleId?: string
  ): Promise<void> {
    try {
      // Get style modifier from styleId (use story.styleId as fallback)
      const effectiveStyleId = styleId || story.styleId;
      const styleModifier = getStylePromptModifier(effectiveStyleId);

      console.log(`[StoryGeneration] Starting to enqueue image generation jobs for story ${storyId}`);
      console.log(`[StoryGeneration] Story has ${story.pages.length} pages, styleId: ${effectiveStyleId || 'none'}, styleModifier: "${styleModifier}"`);

      // Enqueue image generation jobs for all pages with image prompts
      const enqueuePromises: Promise<string>[] = [];
      let pagesWithPrompts = 0;

      for (let pageIndex = 0; pageIndex < story.pages.length; pageIndex++) {
        const page = story.pages[pageIndex];
        
        // Only enqueue if the page has an image prompt
        if (page.imagePrompt) {
          pagesWithPrompts++;
          console.log(`[StoryGeneration] Enqueuing image generation for page ${pageIndex}: "${page.imagePrompt.substring(0, 50)}..."`);
          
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
            console.log(`[StoryGeneration] Successfully enqueued image generation job ${jobId} for page ${pageIndex}`);
            return jobId;
          })
          .catch((error) => {
            // Log but don't fail - individual image generation failures shouldn't break story creation
            console.error(`[StoryGeneration] Failed to enqueue image generation for page ${pageIndex}:`, error);
            if (error instanceof Error) {
              console.error(`[StoryGeneration] Error details: ${error.message}`, error.stack);
            }
            return ''; // Return empty string to indicate failure
          });

          enqueuePromises.push(jobPromise);
        } else {
          console.warn(`[StoryGeneration] Page ${pageIndex} has no imagePrompt, skipping image generation`);
        }
      }

      if (pagesWithPrompts === 0) {
        console.warn(`[StoryGeneration] No pages with image prompts found for story ${storyId}`);
        return;
      }

      // Wait for all jobs to be enqueued (but don't wait for completion)
      console.log(`[StoryGeneration] Waiting for ${enqueuePromises.length} image generation jobs to be enqueued...`);
      const jobIds = await Promise.allSettled(enqueuePromises);
      
      const successfulJobs = jobIds.filter(result => result.status === 'fulfilled' && result.value !== '').length;
      const failedJobs = jobIds.length - successfulJobs;
      
      console.log(`[StoryGeneration] Enqueued ${successfulJobs}/${pagesWithPrompts} image generation jobs for story ${storyId}`);
      
      if (failedJobs > 0) {
        console.warn(`[StoryGeneration] ${failedJobs} image generation jobs failed to enqueue for story ${storyId}`);
        
        // Log details of failed jobs
        jobIds.forEach((result, index) => {
          if (result.status === 'rejected' || (result.status === 'fulfilled' && result.value === '')) {
            console.error(`[StoryGeneration] Failed job details - Page ${index}:`, 
              result.status === 'rejected' ? result.reason : 'Returned empty jobId'
            );
          }
        });
      }
    } catch (error) {
      // Log error but don't throw - image generation is not critical for story creation
      console.error(`[StoryGeneration] Error in enqueueImageGenerationJobs for story ${storyId}:`, error);
      if (error instanceof Error) {
        console.error(`[StoryGeneration] Error stack:`, error.stack);
      }
    }
  }

  /**
   * Extract error message from unknown error type
   * Modern error handling pattern
   */
  private extractErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    if (error && typeof error === 'object' && 'message' in error) {
      return String(error.message);
    }
    return 'Unknown error occurred';
  }
}

