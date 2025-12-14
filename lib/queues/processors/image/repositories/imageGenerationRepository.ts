/**
 * Image Generation Repository
 * Handles database operations for saving image generation prompts and results
 * Provides audit trail and analytics data
 */

import { createClient } from '@/lib/supabase/server';

/**
 * Data for saving an image generation record
 */
export interface ImageGenerationInsertData {
  readonly storyId: string;
  readonly userId: string;
  readonly pageIndex: number;
  readonly imagePrompt: string;
  readonly styleModifier?: string | null;
  readonly finalPrompt: string;
  readonly imageUrl: string;
  readonly format: 'square' | 'portrait';
  readonly model?: string;
  readonly generationTimeMs?: number | null;
}

/**
 * Image Generation Repository Interface
 */
export interface IImageGenerationRepository {
  /**
   * Save an image generation record to the database
   * @param data - Image generation data to save
   * @returns Promise that resolves when saved
   */
  saveImageGeneration(data: ImageGenerationInsertData): Promise<void>;
}

/**
 * Image Generation Repository Implementation
 */
export class ImageGenerationRepository implements IImageGenerationRepository {
  /**
   * Save an image generation record to the database
   * Non-blocking: Logs errors but doesn't throw to avoid breaking image generation flow
   * Validates imageUrl before saving to prevent invalid data
   */
  async saveImageGeneration(data: ImageGenerationInsertData): Promise<void> {
    try {
      // Validate imageUrl before saving
      if (!data.imageUrl || typeof data.imageUrl !== 'string' || data.imageUrl.trim() === '') {
        console.error('Cannot save image generation: imageUrl is empty or invalid', {
          storyId: data.storyId,
          pageIndex: data.pageIndex,
          imageUrl: data.imageUrl,
        });
        return;
      }

      // Validate URL format - must be a valid HTTP/HTTPS URL
      if (!data.imageUrl.startsWith('http://') && !data.imageUrl.startsWith('https://')) {
        console.error('Cannot save image generation: imageUrl is not a valid HTTP URL', {
          storyId: data.storyId,
          pageIndex: data.pageIndex,
          imageUrl: data.imageUrl.substring(0, 100),
        });
        return;
      }

      const supabase = await createClient();

      const insertData = {
        story_id: data.storyId,
        user_id: data.userId,
        page_index: data.pageIndex,
        image_prompt: data.imagePrompt,
        style_modifier: data.styleModifier ?? null,
        final_prompt: data.finalPrompt,
        image_url: data.imageUrl,
        format: data.format,
        model: data.model ?? 'prunaai/z-image-turbo',
        generation_time_ms: data.generationTimeMs ?? null,
      };

      // Note: image_generations table is not in generated types yet, using type assertion
      const { error } = await (supabase as any)
        .from('image_generations')
        .insert(insertData);

      if (error) {
        // Log error but don't throw - saving prompt is non-critical
        console.error('Failed to save image generation to database:', {
          error: error.message,
          errorCode: error.code,
          storyId: data.storyId,
          pageIndex: data.pageIndex,
          imageUrl: data.imageUrl.substring(0, 100),
        });
      } else {
        console.debug('Image generation saved to database successfully', {
          storyId: data.storyId,
          pageIndex: data.pageIndex,
          imageUrl: data.imageUrl.substring(0, 100),
        });
      }
    } catch (error) {
      // Log error but don't throw - saving prompt is non-critical
      console.error('Error saving image generation to database:', {
        error: error instanceof Error ? error.message : String(error),
        storyId: data.storyId,
        pageIndex: data.pageIndex,
      });
    }
  }
}

/**
 * Create an image generation repository instance
 */
export function createImageGenerationRepository(): IImageGenerationRepository {
  return new ImageGenerationRepository();
}
