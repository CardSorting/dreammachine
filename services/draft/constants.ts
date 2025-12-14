/**
 * Draft Service Constants
 * 
 * Centralized constants for draft management
 * 
 * @module services/draft/constants
 */

// ============================================================================
// Default Messages
// ============================================================================

export const DRAFT_MESSAGES = {
  // Success messages
  deleteSuccess: 'Draft deleted successfully',
  duplicateSuccess: 'Draft duplicated successfully',
  publishSuccess: 'Draft published successfully!',
  unpublishSuccess: 'Draft made private',
  
  // Error messages
  deleteError: 'Failed to delete draft',
  duplicateError: 'Failed to duplicate draft',
  publishError: 'Failed to publish draft',
  unpublishError: 'Failed to unpublish draft',
  
  // Validation errors
  invalidDraftId: 'Invalid draft ID',
  draftNotFound: 'Draft not found',
  cannotPublishIncomplete: 'Draft cannot be published: missing required data',
  titleRequired: 'Title is required',
  
  // Operation messages
  operationInProgress: 'Operation already in progress',
} as const;

// ============================================================================
// Default Query Options
// ============================================================================

export const DEFAULT_DRAFT_QUERY_OPTIONS = {
  limit: 50,
  offset: 0,
  sortBy: 'newest' as const,
} as const;

// ============================================================================
// Draft Status Thresholds
// ============================================================================

/**
 * Minimum requirements for draft to be considered "ready"
 */
export const DRAFT_READY_REQUIREMENTS = {
  requiresVideo: true,
  requiresThumbnail: false, // Optional
  requiresAudio: false, // Optional but recommended
} as const;

// ============================================================================
// URL Constants
// ============================================================================

export const DRAFT_ROUTES = {
  edit: '/create',
  profile: '/profile',
} as const;

// ============================================================================
// Operation Constants
// ============================================================================

/**
 * Allowed operations on drafts
 */
export const DRAFT_OPERATIONS = {
  edit: 'edit',
  delete: 'delete',
  duplicate: 'duplicate',
  publish: 'publish',
  unpublish: 'unpublish',
  toggleVisibility: 'toggleVisibility',
} as const;

/**
 * Operation timeout (in milliseconds)
 */
export const OPERATION_TIMEOUT = 30000; // 30 seconds
