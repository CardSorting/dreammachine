/**
 * Unified Action Result Types
 * 
 * Provides consistent result types for all server actions following
 * industry-standard patterns for type-safe API responses.
 * 
 * @module app/actions/types
 */

/**
 * Base result type for all actions
 * Uses discriminated union pattern for type-safe error handling
 */
export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Result type for actions that return a single item
 */
export interface SingleItemResult<T> extends ActionResult<T> {
  data?: T;
}

/**
 * Result type for actions that return a list
 */
export interface ListResult<T> extends ActionResult<T[]> {
  data?: T[];
  total?: number;
}

/**
 * Result type for actions that create an item and return its ID
 */
export interface CreateResult extends ActionResult<{ id: string }> {
  data?: { id: string };
}

/**
 * Result type for mutation actions (update, delete, toggle)
 */
export interface MutationResult extends ActionResult<void> {
  // No additional data needed for mutations
}

// ============================================================================
// Draft-specific types
// ============================================================================

/**
 * Draft status for UI display
 */
export type DraftStatus = 'incomplete' | 'ready' | 'processing' | 'published';

/**
 * Draft metadata for enhanced display
 */
export interface DraftMetadata {
  status: DraftStatus;
  hasVideo: boolean;
  hasAudio: boolean;
  hasThumbnail: boolean;
  lastModified: string;
  createdAt: string;
}

/**
 * Draft with enhanced metadata
 */
export interface DraftWithMetadata {
  id: string;
  title: string;
  styleId?: string;
  audioId?: string;
  videoUrl?: string;
  videoThumbnailUrl?: string;
  metadata: DraftMetadata;
}

/**
 * Options for draft queries
 */
export interface DraftQueryOptions {
  limit?: number;
  offset?: number;
  status?: DraftStatus;
  sortBy?: 'newest' | 'oldest' | 'title';
}

/**
 * Result type for publishing a draft
 */
export interface PublishDraftResult extends ActionResult<{ id: string; isPublic: boolean }> {
  data?: { id: string; isPublic: boolean };
}

// ============================================================================
// Video-specific types
// ============================================================================

/**
 * Video data structure for consistent API responses
 */
export interface VideoData {
  id: string;
  title: string;
  videoUrl: string;
  videoThumbnailUrl?: string;
  videoDescription?: string;
  videoDuration?: number;
  videoViews: number;
  isPublic: boolean;
  userId: string;
  likeCount: number;
  commentCount: number;
  bookmarkCount: number;
  createdAt: string;
  updatedAt: string;
  creator?: {
    id: string;
    username?: string;
    fullName?: string;
    avatarUrl?: string;
    followerCount: number;
  };
}

/**
 * Options for video upload
 */
export interface VideoUploadData {
  videoFile: File;
  thumbnailFile?: File;
  description?: string;
  duration?: number;
}

/**
 * Result for video upload actions
 */
export interface VideoUploadResult extends ActionResult<{ videoId: string; videoUrl: string }> {
  data?: { videoId: string; videoUrl: string };
}

// ============================================================================
// Helper functions for creating results
// ============================================================================

/**
 * Create a successful result
 */
export function success<T>(data?: T): ActionResult<T> {
  return { success: true, data };
}

/**
 * Create an error result
 */
export function failure(error: string): ActionResult<never> {
  return { success: false, error };
}

/**
 * Create a result with ID (for create operations)
 */
export function createdWithId(id: string): CreateResult {
  return { success: true, data: { id } };
}

/**
 * Create a list result
 */
export function listResult<T>(items: T[], total?: number): ListResult<T> {
  return { success: true, data: items, total };
}
