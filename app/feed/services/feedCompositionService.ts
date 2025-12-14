/**
 * Feed Composition Service
 * 
 * Service for intelligently combining and ranking images and videos
 * in the feed with configurable composition strategies.
 */

import type { Story } from '@/types';
import type { FeedImagePost } from '@/lib/supabase/server/queries/feed';
import type {
  UnifiedFeedItem,
  FeedContentType,
  FeedCompositionOptions,
} from '../types';

// =============================================================================
// Default Composition Options
// =============================================================================

const DEFAULT_COMPOSITION_OPTIONS: Required<FeedCompositionOptions> = {
  videoWeight: 0.4,
  imageWeight: 0.3,
  storyWeight: 0.3,
  engagementWeight: 0.4,
  recencyWeight: 0.3,
  minVideoRatio: 0.2,
  minImageRatio: 0.2,
  maxConsecutiveSameType: 3,
};

// =============================================================================
// Feed Composition Service
// =============================================================================

export class FeedCompositionService {
  /**
   * Determines content type from a story
   */
  private static getStoryContentType(story: Story): FeedContentType {
    if (story.hasVideo && story.videoUrl) {
      return 'video';
    }
    return 'story';
  }

  /**
   * Creates a unified feed item from a story
   */
  private static createFeedItemFromStory(story: Story): UnifiedFeedItem {
    const contentType = this.getStoryContentType(story);
    
    return {
      id: story.id || '',
      type: contentType,
      createdAt: story.createdAt || new Date().toISOString(),
      userId: story.userId || '',
      creatorName: story.creatorName || story.creator?.fullName,
      creatorAvatar: story.creatorAvatar || story.creator?.avatarUrl,
      creatorUsername: story.creator?.username,
      viewCount: story.viewCount || story.videoViews || 0,
      likeCount: story.likeCount || 0,
      commentCount: story.commentCount || 0,
      bookmarkCount: story.bookmarkCount || 0,
      trendingScore: story.trendingScore,
      story,
      isLiked: story.isLiked,
      isBookmarked: story.isBookmarked,
    };
  }

  /**
   * Creates a unified feed item from an image post
   */
  private static createFeedItemFromImage(image: FeedImagePost): UnifiedFeedItem {
    return {
      id: image.id,
      type: 'image',
      createdAt: image.createdAt,
      userId: image.userId,
      creatorName: image.creator_name,
      creatorAvatar: image.creator_avatar,
      creatorUsername: image.creator_username,
      viewCount: 0, // Images don't have view counts yet
      likeCount: 0, // Images don't have like counts yet
      trendingScore: image.trending_score,
      image,
    };
  }

  /**
   * Calculates engagement score for a feed item
   */
  private static calculateEngagementScore(item: UnifiedFeedItem): number {
    const views = item.viewCount || 0;
    const likes = item.likeCount || 0;
    const comments = item.commentCount || 0;
    const bookmarks = item.bookmarkCount || 0;
    
    // Weighted engagement score
    return (
      views * 0.1 +
      likes * 0.4 +
      comments * 0.3 +
      bookmarks * 0.2
    );
  }

  /**
   * Calculates recency score (higher for newer content)
   */
  private static calculateRecencyScore(item: UnifiedFeedItem): number {
    const now = Date.now();
    const createdAt = new Date(item.createdAt).getTime();
    const ageInHours = (now - createdAt) / (1000 * 60 * 60);
    
    // Exponential decay: newer content gets higher scores
    return Math.exp(-ageInHours / 48); // Half-life of 48 hours
  }

  /**
   * Calculates content type weight
   */
  private static getContentTypeWeight(
    item: UnifiedFeedItem,
    options: Required<FeedCompositionOptions>
  ): number {
    switch (item.type) {
      case 'video':
        return options.videoWeight;
      case 'image':
        return options.imageWeight;
      case 'story':
        return options.storyWeight;
      default:
        return 0.1;
    }
  }

  /**
   * Calculates rank score for sorting
   */
  private static calculateRankScore(
    item: UnifiedFeedItem,
    options: Required<FeedCompositionOptions>
  ): number {
    const engagementScore = this.calculateEngagementScore(item);
    const recencyScore = this.calculateRecencyScore(item);
    const contentTypeWeight = this.getContentTypeWeight(item, options);
    const trendingScore = item.trendingScore || 0;

    // Normalize trending score (assuming max is around 1000)
    const normalizedTrending = Math.min(trendingScore / 1000, 1);

    // Combined rank score
    return (
      engagementScore * options.engagementWeight +
      recencyScore * options.recencyWeight +
      normalizedTrending * 0.2 +
      contentTypeWeight * 0.1
    );
  }

  /**
   * Ensures content diversity by limiting consecutive same-type items
   */
  private static ensureContentDiversity(
    items: UnifiedFeedItem[],
    maxConsecutive: number
  ): UnifiedFeedItem[] {
    if (items.length === 0 || maxConsecutive <= 0) {
      return items;
    }

    const result: UnifiedFeedItem[] = [];
    let consecutiveCount = 0;
    let lastType: FeedContentType | null = null;

    for (const item of items) {
      if (item.type === lastType) {
        consecutiveCount++;
        if (consecutiveCount > maxConsecutive) {
          // Skip this item to break the streak
          continue;
        }
      } else {
        consecutiveCount = 1;
        lastType = item.type;
      }
      result.push(item);
    }

    return result;
  }

  /**
   * Ensures minimum content ratios
   */
  private static ensureMinimumRatios(
    items: UnifiedFeedItem[],
    minVideoRatio: number,
    minImageRatio: number
  ): UnifiedFeedItem[] {
    if (items.length === 0) {
      return items;
    }

    const videoCount = items.filter(item => item.type === 'video').length;
    const imageCount = items.filter(item => item.type === 'image').length;
    const totalCount = items.length;

    const currentVideoRatio = videoCount / totalCount;
    const currentImageRatio = imageCount / totalCount;

    // If ratios are already met, return as-is
    if (currentVideoRatio >= minVideoRatio && currentImageRatio >= minImageRatio) {
      return items;
    }

    // Re-sort to prioritize underrepresented content types
    const sorted = [...items].sort((a, b) => {
      const aNeedsBoost = 
        (a.type === 'video' && currentVideoRatio < minVideoRatio) ||
        (a.type === 'image' && currentImageRatio < minImageRatio);
      const bNeedsBoost =
        (b.type === 'video' && currentVideoRatio < minVideoRatio) ||
        (b.type === 'image' && currentImageRatio < minImageRatio);

      if (aNeedsBoost && !bNeedsBoost) return -1;
      if (!aNeedsBoost && bNeedsBoost) return 1;
      
      // If both or neither need boost, use rank score
      return (b.rankScore || 0) - (a.rankScore || 0);
    });

    return sorted;
  }

  /**
   * Composes unified feed items from stories and images
   */
  static composeFeedItems(
    stories: Story[],
    images: FeedImagePost[],
    options: FeedCompositionOptions = {}
  ): UnifiedFeedItem[] {
    const opts: Required<FeedCompositionOptions> = {
      ...DEFAULT_COMPOSITION_OPTIONS,
      ...options,
    };

    // Convert stories to unified items
    const storyItems = stories
      .filter(story => story.id) // Filter out invalid stories
      .map(story => this.createFeedItemFromStory(story));

    // Convert images to unified items
    const imageItems = images
      .filter(image => image.id) // Filter out invalid images
      .map(image => this.createFeedItemFromImage(image));

    // Combine all items
    const allItems = [...storyItems, ...imageItems];

    // Calculate rank scores
    const itemsWithScores = allItems.map(item => ({
      ...item,
      rankScore: this.calculateRankScore(item, opts),
    }));

    // Sort by rank score (highest first)
    const sortedItems = itemsWithScores.sort(
      (a, b) => (b.rankScore || 0) - (a.rankScore || 0)
    );

    // Ensure content diversity
    const diverseItems = this.ensureContentDiversity(
      sortedItems,
      opts.maxConsecutiveSameType
    );

    // Ensure minimum ratios
    const balancedItems = this.ensureMinimumRatios(
      diverseItems,
      opts.minVideoRatio,
      opts.minImageRatio
    );

    return balancedItems;
  }

  /**
   * Separates unified feed items back into stories and images
   */
  static separateFeedItems(items: UnifiedFeedItem[]): {
    stories: Story[];
    images: FeedImagePost[];
  } {
    const stories: Story[] = [];
    const images: FeedImagePost[] = [];

    for (const item of items) {
      if (item.story) {
        stories.push(item.story);
      }
      if (item.image) {
        images.push(item.image);
      }
    }

    return { stories, images };
  }

  /**
   * Gets content type distribution statistics
   */
  static getContentDistribution(items: UnifiedFeedItem[]): {
    video: number;
    image: number;
    story: number;
    total: number;
  } {
    const video = items.filter(item => item.type === 'video').length;
    const image = items.filter(item => item.type === 'image').length;
    const story = items.filter(item => item.type === 'story').length;

    return {
      video,
      image,
      story,
      total: items.length,
    };
  }
}
