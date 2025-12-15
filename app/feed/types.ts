/**
 * Feed Types
 * 
 * Type definitions for feed operations with clear separation of concerns.
 */

import type { Story } from '@/types';

// FeedImagePost type definition
export type FeedImagePost = {
  id: string;
  storyId: string;
  pageIndex: number;
  imageUrl: string;
  imagePrompt: string;
  format: 'square' | 'portrait';
  createdAt: string;
  creator_name?: string;
  creator_username?: string;
  creator_avatar?: string;
  creator_id?: string;
  likeCount?: number;
  commentCount?: number;
  bookmarkCount?: number;
};

// =============================================================================
// Feed Tab Types
// =============================================================================

export type FeedTab = 'foryou' | 'following' | 'trending';

// =============================================================================
// Unified Feed Item Types
// =============================================================================

/**
 * Content type discriminator for feed items
 */
export type FeedContentType = 'video' | 'story' | 'image';

/**
 * Unified feed item that can represent videos, stories, or images
 */
export interface UnifiedFeedItem {
  id: string;
  type: FeedContentType;
  createdAt: string;
  userId: string;
  creatorName?: string | null;
  creatorAvatar?: string | null;
  creatorUsername?: string | null;
  
  // Engagement metrics
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  bookmarkCount?: number;
  trendingScore?: number;
  
  // Content-specific data
  story?: Story;
  image?: FeedImagePost;
  
  // User interaction state
  isLiked?: boolean;
  isBookmarked?: boolean;
  
  // Ranking score for sorting
  rankScore?: number;
}

/**
 * Feed composition options for controlling content mix
 */
export interface FeedCompositionOptions {
  videoWeight?: number;      // Weight for video content (0-1)
  imageWeight?: number;      // Weight for image content (0-1)
  storyWeight?: number;      // Weight for story content (0-1)
  engagementWeight?: number;  // Weight for engagement metrics (0-1)
  recencyWeight?: number;     // Weight for recency (0-1)
  minVideoRatio?: number;     // Minimum ratio of videos (0-1)
  minImageRatio?: number;     // Minimum ratio of images (0-1)
  maxConsecutiveSameType?: number; // Max consecutive items of same type
}

// =============================================================================
// Feed State Types
// =============================================================================

export interface FeedState {
  items: UnifiedFeedItem[];
  stories: Story[];
  images: FeedImagePost[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  page: number;
  error: string | null;
  // Pre-composition cache
  preComposedNextPage?: {
    items: UnifiedFeedItem[];
    stories: Story[];
    images: FeedImagePost[];
    page: number;
  };
  isPreComposing?: boolean;
}

export interface FeedLoadOptions {
  page: number;
  limit: number;
  reset?: boolean;
  compositionOptions?: FeedCompositionOptions;
  usePreComposed?: boolean; // Use pre-composed cache if available
}

export interface FeedPreCompositionOptions {
  enabled?: boolean; // Enable pre-composition
  triggerDistance?: number; // Trigger when user is X items from end (default: 3)
  compositionOptions?: FeedCompositionOptions;
}

export interface FeedLoadResult {
  items: UnifiedFeedItem[];
  stories: Story[];
  images: FeedImagePost[];
  hasMore: boolean;
  error: string | null;
}

// =============================================================================
// Feed Enrichment Types
// =============================================================================

export interface StoryEnrichmentData {
  isLiked: boolean;
  isBookmarked: boolean;
}

export interface EnrichmentResult {
  enriched: boolean;
  error?: string;
}

// =============================================================================
// Feed Data Fetching Types
// =============================================================================

export interface FeedDataFetcher {
  fetchStories: (limit: number, offset: number) => Promise<{ stories: Story[]; error: string | null }>;
  fetchImages: (limit: number, offset: number) => Promise<{ images: FeedImagePost[]; error: string | null }>;
}

export interface FeedDataResult {
  stories: Story[];
  images: FeedImagePost[];
  error: string | null;
}
