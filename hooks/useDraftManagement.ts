'use client';

/**
 * Draft Management Hook
 * 
 * Centralized hook for managing drafts with optimistic updates,
 * loading states, and error handling following React best practices.
 * 
 * Uses centralized draft services for business logic.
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
import { draftService } from '@/services/draft/DraftService';
import {
  createInitialOperationState,
  setOperationState as updateOperationState,
} from '@/services/draft/utils';
import { DRAFT_MESSAGES } from '@/services/draft/constants';
import type { DraftOperationState } from '@/services/draft/types';

// ============================================================================
// Types
// ============================================================================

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

const DEFAULT_MESSAGES = DRAFT_MESSAGES;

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

  // Operation state tracking (using centralized utility)
  const [operationState, setOperationState] = useState<DraftOperationState>(
    createInitialOperationState()
  );

  // Computed isOperating flag (using centralized service)
  const isOperating = useMemo(
    () => draftService.isOperating(operationState),
    [operationState]
  );

  // ============================================================================
  // Handlers
  // ============================================================================

  /**
   * Navigate to edit draft
   * Uses centralized service for URL building and validation
   */
  const handleEdit = useCallback(
    (draftId: string) => {
      if (!draftService.validateDraftId(draftId)) {
        console.error('Invalid draft ID:', draftId);
        return;
      }
      
      setOperationState(prev => updateOperationState(prev, 'edit', draftId));
      const editUrl = draftService.buildEditUrl(draftId);
      router.push(editUrl);
    },
    [router]
  );

  /**
   * Delete a draft
   * Uses centralized validation service
   */
  const handleDelete = useCallback(
    async (draftId: string): Promise<boolean> => {
      if (!draftService.validateDraftId(draftId)) {
        showError(msgs.deleteError);
        return false;
      }

      setOperationState(prev => updateOperationState(prev, 'delete', draftId));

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
        setOperationState(prev => updateOperationState(prev, 'delete', null));
      }
    },
    [onRefresh, success, showError, msgs]
  );

  /**
   * Duplicate a draft
   * Uses centralized validation service
   */
  const handleDuplicate = useCallback(
    async (draftId: string): Promise<string | null> => {
      if (!draftService.validateDraftId(draftId)) {
        showError(msgs.duplicateError);
        return null;
      }

      setOperationState(prev => updateOperationState(prev, 'duplicate', draftId));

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
        setOperationState(prev => updateOperationState(prev, 'duplicate', null));
      }
    },
    [onRefresh, success, showError, msgs]
  );

  /**
   * Toggle draft visibility
   * Uses centralized validation service
   */
  const handleToggleVisibility = useCallback(
    async (draftId: string, isPublic: boolean): Promise<boolean> => {
      if (!draftService.validateDraftId(draftId)) {
        showError(isPublic ? msgs.publishError : msgs.unpublishError);
        return false;
      }

      setOperationState(prev => updateOperationState(prev, 'toggle', draftId));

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
        setOperationState(prev => updateOperationState(prev, 'toggle', null));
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
 * Uses centralized validation
 */
export function useDraftClickHandler(
  onEdit: (draftId: string) => void
): (event: React.MouseEvent, draftId: string) => void {
  return useCallback(
    (event: React.MouseEvent, draftId: string) => {
      // Validate draft ID first
      if (!draftService.validateDraftId(draftId)) {
        console.error('Invalid draft ID in click handler:', draftId);
        return;
      }

      // Don't navigate if clicking on a button, menu, or link
      const target = event.target as HTMLElement;
      if (
        target.closest('button') || 
        target.closest('[role="button"]') || 
        target.closest('a') ||
        target.closest('[data-prevent-navigation]')
      ) {
        return;
      }
      
      onEdit(draftId);
    },
    [onEdit]
  );
}
