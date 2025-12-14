/**
 * Draft Service Types
 * 
 * Centralized type definitions for draft management
 * following industry-standard type safety practices
 * 
 * @module services/draft/types
 */

import type { Story } from '@/types';

// ============================================================================
// Draft Status & Metadata
// ============================================================================

/**
 * Draft completion status
 */
export type DraftStatus = 'incomplete' | 'ready' | 'published';

/**
 * Draft metadata for enhanced draft information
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

// ============================================================================
// Draft Query Options
// ============================================================================

/**
 * Options for querying drafts
 */
export interface DraftQueryOptions {
  limit?: number;
  offset?: number;
  sortBy?: 'newest' | 'oldest';
  status?: DraftStatus;
}

// ============================================================================
// Draft Operation State
// ============================================================================

/**
 * Operation state tracking for draft operations
 */
export interface DraftOperationState {
  deletingId: string | null;
  duplicatingId: string | null;
  togglingId: string | null;
  editingId: string | null;
}

/**
 * Draft operation type
 */
export type DraftOperation = 'delete' | 'duplicate' | 'toggle' | 'edit';

/**
 * Draft operation result
 */
export interface DraftOperationResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

// ============================================================================
// Draft Update Data
// ============================================================================

/**
 * Data structure for updating a draft
 */
export interface DraftUpdateData {
  title?: string;
  styleId?: string;
  audioId?: string;
}

/**
 * Data structure for creating a draft
 */
export interface DraftCreateData {
  title: string;
  styleId?: string;
  audioId?: string;
}

// ============================================================================
// Draft Service Interfaces
// ============================================================================

/**
 * Draft metadata computation service interface
 */
export interface IDraftMetadataService {
  /**
   * Compute draft status from story data
   */
  computeStatus(story: Story): DraftStatus;

  /**
   * Compute full metadata from story data
   */
  computeMetadata(story: Story): DraftMetadata;

  /**
   * Convert story to draft with metadata
   */
  storyToDraft(story: Story): DraftWithMetadata;
}

/**
 * Draft validation service interface
 */
export interface IDraftValidationService {
  /**
   * Validate draft ID
   */
  validateDraftId(draftId: string | null | undefined): boolean;

  /**
   * Validate draft create data
   */
  validateCreateData(data: Partial<DraftCreateData>): { valid: boolean; error?: string };

  /**
   * Validate draft update data
   */
  validateUpdateData(data: Partial<DraftUpdateData>): { valid: boolean; error?: string };

  /**
   * Check if draft can be published
   */
  canPublish(story: Story): { canPublish: boolean; reason?: string };
}

/**
 * Draft service interface (facade)
 */
export interface IDraftService {
  /**
   * Get operation state for a draft
   */
  getOperationState(draftId: string, state: DraftOperationState): boolean;

  /**
   * Check if any operation is in progress
   */
  isOperating(state: DraftOperationState): boolean;

  /**
   * Build edit URL for a draft
   */
  buildEditUrl(draftId: string): string;

  /**
   * Generate duplicate title
   */
  generateDuplicateTitle(originalTitle: string): string;
}

// ============================================================================
// Draft Action Results
// ============================================================================

/**
 * Result from draft list query
 */
export interface DraftListResult {
  drafts: DraftWithMetadata[];
  total: number;
  hasMore: boolean;
}

/**
 * Result from draft publish/unpublish
 */
export interface DraftVisibilityResult {
  id: string;
  isPublic: boolean;
}
