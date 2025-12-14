/**
 * Image queries
 * 
 * Server-side queries for fetching user images from image_generations table
 */

import { createClient } from '../../server';
import { handleDatabaseError } from '../../errors';

export interface ImagePost {
  id: string;
  storyId: string;
  userId: string;
  pageIndex: number;
  imagePrompt: string;
  styleModifier: string | null;
  finalPrompt: string;
  imageUrl: string;
  format: 'square' | 'portrait';
  model: string;
  generationTimeMs: number | null;
  createdAt: string;
  // Story info (if available)
  storyTitle?: string;
}

/**
 * Get user's image posts from image_generations table
 * 
 * @param userId - User ID
 * @param options - Query options
 * @returns Array of image posts
 * @throws {DatabaseError} If query fails
 */
export async function getUserImagePosts(
  userId: string,
  options: {
    limit?: number;
    offset?: number;
  } = {}
): Promise<ImagePost[]> {
  const supabase = await createClient();

  const {
    limit = 50,
    offset = 0,
  } = options;

  // Query image_generations with optional story info
  // Note: image_generations table is not in generated types yet, using type assertion
  const { data: images, error } = await (supabase as any)
    .from('image_generations')
    .select(`
      *,
      stories (
        id,
        title
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw handleDatabaseError(error);
  }

  return (images || [])
    .map((img: any) => ({
      id: img.id,
      storyId: img.story_id,
      userId: img.user_id,
      pageIndex: img.page_index,
      imagePrompt: img.image_prompt,
      styleModifier: img.style_modifier,
      finalPrompt: img.final_prompt,
      imageUrl: img.image_url,
      format: img.format as 'square' | 'portrait',
      model: img.model,
      generationTimeMs: img.generation_time_ms,
      createdAt: img.created_at,
      storyTitle: img.stories?.title || undefined,
    }))
    // Filter out images with invalid or missing URLs
    .filter((img: ImagePost) => {
      if (!img.imageUrl || typeof img.imageUrl !== 'string' || img.imageUrl.trim() === '') {
        console.warn('Image post has invalid URL, filtering out:', {
          id: img.id,
          storyId: img.storyId,
          pageIndex: img.pageIndex,
        });
        return false;
      }
      // Basic URL validation - must start with http:// or https://
      if (!img.imageUrl.startsWith('http://') && !img.imageUrl.startsWith('https://')) {
        console.warn('Image post has non-HTTP URL, filtering out:', {
          id: img.id,
          storyId: img.storyId,
          pageIndex: img.pageIndex,
          imageUrl: img.imageUrl.substring(0, 50),
        });
        return false;
      }
      return true;
    }) as ImagePost[];
}
