/**
 * Draft Service Utilities
 * 
 * Shared utility functions for draft operations
 * Following DRY principles
 * 
 * @module services/draft/utils
 */

import type { DraftOperationState, DraftStatus } from './types';
import { DRAFT_ROUTES } from './constants';

// ============================================================================
// Operation State Utilities
// ============================================================================

/**
 * Check if a draft operation is in progress
 */
export function isDraftOperating(state: DraftOperationState): boolean {
  return (
    state.deletingId !== null ||
    state.duplicatingId !== null ||
    state.togglingId !== null ||
    state.editingId !== null
  );
}

/**
 * Check if a specific draft has an operation in progress
 */
export function isDraftOperatingById(
  draftId: string,
  state: DraftOperationState
): boolean {
  return (
    state.deletingId === draftId ||
    state.duplicatingId === draftId ||
    state.togglingId === draftId ||
    state.editingId === draftId
  );
}

/**
 * Create initial operation state
 */
export function createInitialOperationState(): DraftOperationState {
  return {
    deletingId: null,
    duplicatingId: null,
    togglingId: null,
    editingId: null,
  };
}

/**
 * Set operation state for a specific operation
 */
export function setOperationState(
  state: DraftOperationState,
  operation: 'delete' | 'duplicate' | 'toggle' | 'edit',
  draftId: string | null
): DraftOperationState {
  return {
    ...state,
    [`${operation}ingId`]: draftId,
  } as DraftOperationState;
}

// ============================================================================
// URL Utilities
// ============================================================================

/**
 * Build edit URL for a draft
 */
export function buildDraftEditUrl(draftId: string): string {
  return `${DRAFT_ROUTES.edit}?storyId=${encodeURIComponent(draftId)}`;
}

/**
 * Parse storyId from edit URL
 */
export function parseStoryIdFromUrl(url: string): string | null {
  try {
    const urlObj = new URL(url, window.location.origin);
    return urlObj.searchParams.get('storyId');
  } catch {
    return null;
  }
}

// ============================================================================
// Title Utilities
// ============================================================================

/**
 * Generate duplicate title
 */
export function generateDuplicateTitle(originalTitle: string): string {
  // Remove existing copy suffix if present
  const baseTitle = originalTitle.replace(/\s*\(Copy(?:\s+\d+)?\)\s*$/, '').trim();
  
  // Try to find existing copy number
  const copyMatch = originalTitle.match(/\(Copy\s+(\d+)\)$/);
  if (copyMatch) {
    const copyNumber = parseInt(copyMatch[1], 10);
    return `${baseTitle} (Copy ${copyNumber + 1})`;
  }
  
  // Check if it ends with (Copy)
  if (originalTitle.match(/\(Copy\)$/)) {
    return `${baseTitle} (Copy 2)`;
  }
  
  // First copy
  return `${baseTitle} (Copy)`;
}

/**
 * Validate draft title
 */
export function validateDraftTitle(title: string): { valid: boolean; error?: string } {
  if (!title || title.trim().length === 0) {
    return { valid: false, error: 'Title is required' };
  }
  
  if (title.length > 200) {
    return { valid: false, error: 'Title must be 200 characters or less' };
  }
  
  return { valid: true };
}

// ============================================================================
// Status Utilities
// ============================================================================

/**
 * Get human-readable status label
 */
export function getStatusLabel(status: DraftStatus): string {
  switch (status) {
    case 'incomplete':
      return 'Incomplete';
    case 'ready':
      return 'Ready to Publish';
    case 'published':
      return 'Published';
    default:
      return 'Unknown';
  }
}

/**
 * Check if status indicates draft is ready for publishing
 */
export function isStatusReady(status: DraftStatus): boolean {
  return status === 'ready';
}

/**
 * Check if status indicates draft is published
 */
export function isStatusPublished(status: DraftStatus): boolean {
  return status === 'published';
}

// ============================================================================
// ID Utilities
// ============================================================================

/**
 * Validate draft ID
 */
export function validateDraftId(id: string | null | undefined): boolean {
  if (!id || typeof id !== 'string') {
    return false;
  }
  
  // UUID v4 format validation (basic)
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

/**
 * Sanitize draft ID
 */
export function sanitizeDraftId(id: string | null | undefined): string | null {
  if (!validateDraftId(id)) {
    return null;
  }
  return id as string;
}

// ============================================================================
// Array Utilities
// ============================================================================

/**
 * Filter drafts by status
 */
export function filterDraftsByStatus<T extends { metadata: { status: DraftStatus } }>(
  drafts: T[],
  status?: DraftStatus
): T[] {
  if (!status) {
    return drafts;
  }
  
  return drafts.filter(draft => draft.metadata.status === status);
}

/**
 * Sort drafts by date
 */
export function sortDraftsByDate<T extends { metadata: { lastModified: string; createdAt: string } }>(
  drafts: T[],
  sortBy: 'newest' | 'oldest' = 'newest'
): T[] {
  const sorted = [...drafts].sort((a, b) => {
    const dateA = new Date(a.metadata.lastModified || a.metadata.createdAt).getTime();
    const dateB = new Date(b.metadata.lastModified || b.metadata.createdAt).getTime();
    return sortBy === 'newest' ? dateB - dateA : dateA - dateB;
  });
  
  return sorted;
}
