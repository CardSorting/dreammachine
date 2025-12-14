'use client';

/**
 * Draft Management Hook
 * 
 * Centralized hook for managing drafts with optimistic updates,
 * loading states, and error handling following React best practices.
 * 
 * @module hooks/useDraftManagement
 */

import { useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/useToast';
import {
  deleteDraftAction,
  duplicateDraftAction,
  toggleDraftVisibilityAction,
} from '@/app/actions/drafts';
import type { Story } from '@/types';

// ============================================================================
// Types
// ============================================================================

/**
 * Draft operation state for tracking in-progress operations
 */
interface DraftOperationState {
  deletingId: string | null;
  duplicatingId: string | null;
  togglingId: string | null;
  editingId: string | null;
}

/**
 * Draft management hook return type
 */
interface UseDraftManagementReturn {
  // Operation states
  operationState: DraftOperationState;
  isOperating: boolean;
  
  // Handlers
  handleEdit: (draftId: string) => void;
  handleDelete: (draftId: string) => Promise<boolean>;
  handleDuplicate: (draftId: string) => Promise<string | null>;
  handlePublish: (draftId: string) => Promise<boolean>;
  handleUnpublish: (draftId: string) => Promise<boolean>;
  handleToggleVisibility: (draftId: string, isPublic: boolean) => Promise<boolean>;
  
  // Bulk operations
  handleDeleteMultiple: (draftIds: string[]) => Promise<number>;
}

/**
 * Options for the draft management hook
 */
interface UseDraftManagementOptions {
  /**
   * Callback to refresh drafts list after mutations
   */
  onRefresh?: () => Promise<void>;
  
  /**
   * Callback to refresh public stories after publishing
   */
  onRefreshPublic?: () => Promise<void>;
  
  /**
   * Custom success message templates
   */
  messages?: {
    deleteSuccess?: string;
    duplicateSuccess?: string;
    publishSuccess?: string;
    unpublishSuccess?: string;
    deleteError?: string;
    duplicateError?: string;
    publishError?: string;
    unpublishError?: string;
  };
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_MESSAGES = {
  deleteSuccess: 'Draft deleted successfully',
  duplicateSuccess: 'Draft duplicated successfully',
  publishSuccess: 'Draft published successfully!',
  unpublishSuccess: 'Draft made private',
  deleteError: 'Failed to delete draft',
  duplicateError: 'Failed to duplicate draft',
  publishError: 'Failed to publish draft',
  unpublishError: 'Failed to unpublish draft',
};

// ============================================================================
// Hook Implementation
// ============================================================================

/**
 * Hook for managing drafts with full CRUD operations
 * 
 * @param options - Hook options
 * @returns Draft management handlers and state
 * 
 * @example
 * ```tsx
 * const {
 *   operationState,
 *   handleEdit,
 *   handleDelete,
 *   handlePublish,
 * } = useDraftManagement({
 *   onRefresh: refetchDrafts,
 *   onRefreshPublic: refetchPublicStories,
 * });
 * ```
 */
export function useDraftManagement(
  options: UseDraftManagementOptions = {}
): UseDraftManagementReturn {
  const router = useRouter();
  const { success, error: showError } = useToast();
  
  const { onRefresh, onRefreshPublic, messages = {} } = options;
  const msgs = { ...DEFAULT_MESSAGES, ...messages };

  // Operation state tracking
  const [operationState, setOperationState] = useState<DraftOperationState>({
    deletingId: null,
    duplicatingId: null,
    togglingId: null,
    editingId: null,
  });

  // Computed isOperating flag
  const isOperating = useMemo(
    () =>
      operationState.deletingId !== null ||
      operationState.duplicatingId !== null ||
      operationState.togglingId !== null ||
      operationState.editingId !== null,
    [operationState]
  );

  // ============================================================================
  // Handlers
  // ============================================================================

  /**
   * Navigate to edit draft
   */
  const handleEdit = useCallback(
    (draftId: string) => {
      if (!draftId) return;
      setOperationState(prev => ({ ...prev, editingId: draftId }));
      router.push(`/create?storyId=${draftId}`);
    },
    [router]
  );

  /**
   * Delete a draft
   */
  const handleDelete = useCallback(
    async (draftId: string): Promise<boolean> => {
      if (!draftId) return false;

      setOperationState(prev => ({ ...prev, deletingId: draftId }));

      try {
        const result = await deleteDraftAction(draftId);

        if (result.success) {
          await onRefresh?.();
          success(msgs.deleteSuccess);
          return true;
        } else {
          showError(result.error || msgs.deleteError);
          return false;
        }
      } catch (err) {
        showError(msgs.deleteError);
        console.error('Error deleting draft:', err);
        return false;
      } finally {
        setOperationState(prev => ({ ...prev, deletingId: null }));
      }
    },
    [onRefresh, success, showError, msgs]
  );

  /**
   * Duplicate a draft
   */
  const handleDuplicate = useCallback(
    async (draftId: string): Promise<string | null> => {
      if (!draftId) return null;

      setOperationState(prev => ({ ...prev, duplicatingId: draftId }));

      try {
        const result = await duplicateDraftAction(draftId);

        if (result.success && result.data?.id) {
          await onRefresh?.();
          success(msgs.duplicateSuccess);
          return result.data.id;
        } else {
          showError(result.error || msgs.duplicateError);
          return null;
        }
      } catch (err) {
        showError(msgs.duplicateError);
        console.error('Error duplicating draft:', err);
        return null;
      } finally {
        setOperationState(prev => ({ ...prev, duplicatingId: null }));
      }
    },
    [onRefresh, success, showError, msgs]
  );

  /**
   * Toggle draft visibility
   */
  const handleToggleVisibility = useCallback(
    async (draftId: string, isPublic: boolean): Promise<boolean> => {
      if (!draftId) return false;

      setOperationState(prev => ({ ...prev, togglingId: draftId }));

      try {
        const result = await toggleDraftVisibilityAction(draftId, isPublic);

        if (result.success) {
          // Refresh both drafts and public stories
          await Promise.all([onRefresh?.(), onRefreshPublic?.()]);
          success(isPublic ? msgs.publishSuccess : msgs.unpublishSuccess);
          return true;
        } else {
          showError(result.error || (isPublic ? msgs.publishError : msgs.unpublishError));
          return false;
        }
      } catch (err) {
        showError(isPublic ? msgs.publishError : msgs.unpublishError);
        console.error('Error toggling visibility:', err);
        return false;
      } finally {
        setOperationState(prev => ({ ...prev, togglingId: null }));
      }
    },
    [onRefresh, onRefreshPublic, success, showError, msgs]
  );

  /**
   * Publish a draft
   */
  const handlePublish = useCallback(
    (draftId: string) => handleToggleVisibility(draftId, true),
    [handleToggleVisibility]
  );

  /**
   * Unpublish a draft
   */
  const handleUnpublish = useCallback(
    (draftId: string) => handleToggleVisibility(draftId, false),
    [handleToggleVisibility]
  );

  /**
   * Delete multiple drafts
   */
  const handleDeleteMultiple = useCallback(
    async (draftIds: string[]): Promise<number> => {
      let successCount = 0;

      for (const draftId of draftIds) {
        const result = await handleDelete(draftId);
        if (result) successCount++;
      }

      return successCount;
    },
    [handleDelete]
  );

  // ============================================================================
  // Return
  // ============================================================================

  return useMemo(
    () => ({
      operationState,
      isOperating,
      handleEdit,
      handleDelete,
      handleDuplicate,
      handlePublish,
      handleUnpublish,
      handleToggleVisibility,
      handleDeleteMultiple,
    }),
    [
      operationState,
      isOperating,
      handleEdit,
      handleDelete,
      handleDuplicate,
      handlePublish,
      handleUnpublish,
      handleToggleVisibility,
      handleDeleteMultiple,
    ]
  );
}

// ============================================================================
// Utility Hook: Draft Click Handler
// ============================================================================

/**
 * Hook for handling draft card clicks
 * Distinguishes between card clicks and button clicks
 */
export function useDraftClickHandler(
  onEdit: (draftId: string) => void
): (event: React.MouseEvent, draftId: string) => void {
  return useCallback(
    (event: React.MouseEvent, draftId: string) => {
      // Don't navigate if clicking on a button or menu
      const target = event.target as HTMLElement;
      if (target.closest('button') || target.closest('[role="button"]')) {
        return;
      }
      if (draftId) {
        onEdit(draftId);
      }
    },
    [onEdit]
  );
}
