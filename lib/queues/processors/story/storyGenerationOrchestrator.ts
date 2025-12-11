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
import { GeminiStoryService } from './services/geminiStoryService';
import { StoryRepository, type IStoryRepository } from './repositories/storyRepository';
import { StoryImageService } from './services/storyImageService';
import { StoryProgressService } from './services/progressService';

/**
 * Dependencies for the orchestrator
 * All dependencies are required - no optional parameters for modern code
 */
export interface StoryGenerationDependencies {
  readonly geminiService: GeminiStoryService;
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

      // Stage 4: Upload images (non-blocking)
      await this.uploadImages(generatedStory, storyId, userId);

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
   */
  private async generateStoryStructure(
    jobData: StoryGenerationJobData
  ): Promise<Story> {
    switch (jobData.type) {
      case 'generate-story-text':
        return await this.dependencies.geminiService.generateFromText({
          text: jobData.input.text,
          context: jobData.input.context,
        });

      case 'generate-story-audio':
        return await this.dependencies.geminiService.generateFromAudio({
          audioBase64: jobData.input.audioBase64,
          mimeType: jobData.input.mimeType,
          context: jobData.input.context,
        });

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
   */
  private async saveStory(story: Story, userId: string): Promise<string> {
    try {
      const { storyId } = await this.dependencies.repository.createStory({
        userId,
        title: story.title,
        styleId: story.styleId,
        audioId: story.audioId,
      });

      // Insert story pages
      const pagesData = story.pages.map((page, index) => ({
        storyId,
        pageNumber: page.pageNumber ?? index + 1,
        slideTitle: page.slideTitle ?? null,
        narration: page.narration,
        imagePrompt: page.imagePrompt,
        imageData: page.imageData ?? null,
        startTime: page.startTime ?? null,
      }));

      // story_pages table was removed - videos don't have pages
      // Skip page creation for videos
      try {
        await this.dependencies.repository.createStoryPages(pagesData);
      } catch (error) {
        // Ignore error if table doesn't exist (expected for videos)
        console.warn('Could not create story pages (expected for videos):', error);
      }

      story.id = storyId;
      return storyId;
    } catch (error) {
      console.error('Failed to save story:', error);
      // Continue even if save fails - return the story anyway
      throw error;
    }
  }

  /**
   * Upload images for story pages
   * This is non-blocking and errors are logged but don't fail the job
   */
  private async uploadImages(
    story: Story,
    storyId: string,
    userId: string
  ): Promise<void> {
    try {
      await this.dependencies.imageService.uploadStoryImages(
        story,
        storyId,
        userId,
        this.dependencies.repository
      );
    } catch (error) {
      // Image upload failures are non-critical
      console.error('Error during image upload (non-critical):', error);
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

