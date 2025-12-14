/**
 * Feed Enrichment Service
 * 
 * Service layer for enriching stories with user interaction data.
 * Handles batch enrichment operations for better performance.
 */

import { hasLikedStoryAction, hasBookmarkedStoryAction } from '@/app/actions/social';
import type { Story } from '@/types';
import type { StoryEnrichmentData } from '../types';

// =============================================================================
// Feed Enrichment Service
// =============================================================================

export class FeedEnrichmentService {
  /**
   * Enriches a single story with user interaction data
   */
  static async enrichStory(
    story: Story,
    userId: string | null
  ): Promise<Story> {
    if (!userId || !story.id) {
      return {
        ...story,
        isLiked: false,
        isBookmarked: false,
        pages: story.pages || [],
      };
    }

    try {
      const [likeResult, bookmarkResult] = await Promise.all([
        hasLikedStoryAction(story.id),
        hasBookmarkedStoryAction(story.id),
      ]);

      return {
        ...story,
        isLiked: likeResult.isLiked,
        isBookmarked: bookmarkResult.isBookmarked,
        pages: story.pages || [],
      };
    } catch (error) {
      console.error(`[FeedEnrichmentService] Error enriching story ${story.id}:`, error);
      return {
        ...story,
        isLiked: false,
        isBookmarked: false,
        pages: story.pages || [],
      };
    }
  }

  /**
   * Enriches multiple stories with user interaction data in parallel
   * Uses batch processing for better performance
   */
  static async enrichStories(
    stories: Story[],
    userId: string | null
  ): Promise<Story[]> {
    if (!userId || stories.length === 0) {
      return stories.map(story => ({
        ...story,
        isLiked: false,
        isBookmarked: false,
        pages: story.pages || [],
      }));
    }

    try {
      // Process stories in parallel with controlled concurrency
      const enrichedStories = await Promise.all(
        stories.map(story => this.enrichStory(story, userId))
      );

      return enrichedStories;
    } catch (error) {
      console.error('[FeedEnrichmentService] Error enriching stories:', error);
      // Return stories with default enrichment values on error
      return stories.map(story => ({
        ...story,
        isLiked: false,
        isBookmarked: false,
        pages: story.pages || [],
      }));
    }
  }

  /**
   * Gets enrichment data for a single story (without full story object)
   * Useful for updating existing stories
   */
  static async getEnrichmentData(
    storyId: string,
    userId: string | null
  ): Promise<StoryEnrichmentData> {
    if (!userId) {
      return { isLiked: false, isBookmarked: false };
    }

    try {
      const [likeResult, bookmarkResult] = await Promise.all([
        hasLikedStoryAction(storyId),
        hasBookmarkedStoryAction(storyId),
      ]);

      return {
        isLiked: likeResult.isLiked,
        isBookmarked: bookmarkResult.isBookmarked,
      };
    } catch (error) {
      console.error(`[FeedEnrichmentService] Error getting enrichment for ${storyId}:`, error);
      return { isLiked: false, isBookmarked: false };
    }
  }
}
