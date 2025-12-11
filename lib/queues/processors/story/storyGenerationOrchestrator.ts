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

      // Stage 4: Complete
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

