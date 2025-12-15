/**
 * Feed Data Service
 * 
 * Service layer for fetching feed data with clear separation of concerns.
 * Handles all data fetching logic for different feed types.
 */

import {
  getFeedStoriesAction,
  getFollowingFeedAction,
  getTrendingStoriesAction,
  getFeedWithImagesAction,
  getTrendingImagePostsAction,
  getFollowingImagePostsAction,
} from '@/app/actions/social';
import type { Story } from '@/types';
// FeedImagePost type - define locally or import from appropriate location
type FeedImagePost = {
  id: string;
  storyId: string;
  pageIndex: number;
  imageUrl: string;
  imagePrompt: string;
  createdAt: string;
  creator?: {
    id: string;
    username?: string;
    fullName?: string;
    avatarUrl?: string;
  };
};
import type { FeedTab, FeedDataResult } from '../types';

// =============================================================================
// Feed Data Service
// =============================================================================

export class FeedDataService {
  /**
   * Fetches feed data for "For You" tab
   */
  static async fetchForYouFeed(
    userId: string | null,
    limit: number,
    offset: number
  ): Promise<FeedDataResult> {
    try {
      if (!userId) {
        // For non-authenticated users, show trending
        return this.fetchTrendingFeed(limit, offset);
      }

      // For authenticated users, use feed with images
      const feedResult = await getFeedWithImagesAction(limit, offset);
      
      if (feedResult.items && feedResult.items.length > 0) {
        const feedStories = feedResult.items.filter(
          (item: any) => !item.type || item.type !== 'image'
        );
        const feedImages = feedResult.items.filter(
          (item: any) => item.type === 'image'
        );
        
        return {
          stories: feedStories as Story[],
          images: feedImages as FeedImagePost[],
          error: null,
        };
      }

      // Fallback to regular feed if no mixed feed items
      const result = await getFeedStoriesAction(limit, offset);
      return {
        stories: result.stories || [],
        images: [],
        error: result.error,
      };
    } catch (error) {
      console.error('[FeedDataService] Error fetching For You feed:', error);
      return {
        stories: [],
        images: [],
        error: error instanceof Error ? error.message : 'Failed to load feed',
      };
    }
  }

  /**
   * Fetches feed data for "Following" tab
   */
  static async fetchFollowingFeed(
    userId: string | null,
    limit: number,
    offset: number
  ): Promise<FeedDataResult> {
    try {
      if (!userId) {
        return {
          stories: [],
          images: [],
          error: 'Please log in to see stories from users you follow',
        };
      }

      const [followingStories, followingImages] = await Promise.all([
        getFollowingFeedAction(limit, offset),
        getFollowingImagePostsAction(limit, offset),
      ]);

      return {
        stories: followingStories.stories || [],
        images: followingImages.images || [],
        error: followingStories.error || followingImages.error || null,
      };
    } catch (error) {
      console.error('[FeedDataService] Error fetching Following feed:', error);
      return {
        stories: [],
        images: [],
        error: error instanceof Error ? error.message : 'Failed to load feed',
      };
    }
  }

  /**
   * Fetches feed data for "Trending" tab
   */
  static async fetchTrendingFeed(
    limit: number,
    offset: number
  ): Promise<FeedDataResult> {
    try {
      const [trendingStories, trendingImages] = await Promise.all([
        getTrendingStoriesAction(limit, offset),
        getTrendingImagePostsAction(limit, offset),
      ]);

      return {
        stories: trendingStories.stories || [],
        images: trendingImages.images || [],
        error: trendingStories.error || trendingImages.error || null,
      };
    } catch (error) {
      console.error('[FeedDataService] Error fetching Trending feed:', error);
      return {
        stories: [],
        images: [],
        error: error instanceof Error ? error.message : 'Failed to load feed',
      };
    }
  }

  /**
   * Fetches feed data based on active tab
   */
  static async fetchFeedData(
    tab: FeedTab,
    userId: string | null,
    limit: number,
    offset: number
  ): Promise<FeedDataResult> {
    switch (tab) {
      case 'foryou':
        return this.fetchForYouFeed(userId, limit, offset);
      case 'following':
        return this.fetchFollowingFeed(userId, limit, offset);
      case 'trending':
        return this.fetchTrendingFeed(limit, offset);
      default:
        return {
          stories: [],
          images: [],
          error: `Unknown feed tab: ${tab}`,
        };
    }
  }
}
