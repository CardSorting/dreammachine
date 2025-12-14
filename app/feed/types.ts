/**
 * Feed Types
 * 
 * Type definitions for feed operations with clear separation of concerns.
 */

import type { Story } from '@/types';
import type { FeedImagePost } from '@/lib/supabase/server/queries/feed';

// =============================================================================
// Feed Tab Types
// =============================================================================

export type FeedTab = 'foryou' | 'following' | 'trending';

// =============================================================================
// Feed State Types
// =============================================================================

export interface FeedState {
  stories: Story[];
  images: FeedImagePost[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  page: number;
  error: string | null;
}

export interface FeedLoadOptions {
  page: number;
  limit: number;
  reset?: boolean;
}

export interface FeedLoadResult {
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
