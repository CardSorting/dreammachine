/**
 * Server-side image service
 * 
 * This service provides server-side operations for image posts.
 * All operations use the server Supabase client and can only be used in
 * Server Components, Server Actions, and Route Handlers.
 */

import * as imageQueries from '../queries/images';

// ============================================================================
// Image Posts
// ============================================================================

/**
 * Get user's image posts
 * 
 * @param userId - User ID
 * @param limit - Maximum number of images to return
 * @param offset - Number of images to skip
 * @returns Array of image posts
 */
export async function getUserImagePosts(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<imageQueries.ImagePost[]> {
  return imageQueries.getUserImagePosts(userId, { limit, offset });
}
