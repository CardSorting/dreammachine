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
   */
  async saveImageGeneration(data: ImageGenerationInsertData): Promise<void> {
    try {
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
        console.error('Failed to save image generation prompt:', {
          error: error.message,
          storyId: data.storyId,
          pageIndex: data.pageIndex,
        });
      }
    } catch (error) {
      // Log error but don't throw - saving prompt is non-critical
      console.error('Error saving image generation prompt:', error);
    }
  }
}

/**
 * Create an image generation repository instance
 */
export function createImageGenerationRepository(): IImageGenerationRepository {
  return new ImageGenerationRepository();
}
