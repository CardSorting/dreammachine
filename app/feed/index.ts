/**
 * Feed Module
 * 
 * Centralized exports for the feed module.
 * Provides clean API for feed-related functionality.
 */

// Types
export type { FeedTab, FeedState, FeedLoadOptions, FeedLoadResult } from './types';

// Hooks
export { useFeedData, useFeedPagination, useFeedPreComposition } from './hooks';
export type {
  UseFeedDataReturn,
  UseFeedPaginationReturn,
  UseFeedPreCompositionReturn,
} from './hooks';

// Services
export { FeedDataService, FeedEnrichmentService, FeedCompositionService } from './services';

// Components
export { TabNavigation, BottomNavigation } from './components';
export type { TabNavigationProps, BottomNavigationProps } from './components';

// Utils
export * from './utils';
