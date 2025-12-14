/**
 * Draft Service (Facade)
 * 
 * Main facade service for draft operations
 * Coordinates between metadata, validation, and utility services
 * Following facade pattern for simplified API
 * 
 * @module services/draft/DraftService
 */

import type {
  IDraftService,
  DraftOperationState,
} from './types';
import {
  isDraftOperating,
  isDraftOperatingById,
  buildDraftEditUrl,
  generateDuplicateTitle,
} from './utils';
import { draftMetadataService } from './DraftMetadataService';
import { draftValidationService } from './DraftValidationService';

/**
 * Main draft service facade
 * Provides unified interface for all draft operations
 * 
 * This service coordinates between:
 * - DraftMetadataService: Metadata computation
 * - DraftValidationService: Validation logic
 * - Utils: Helper functions
 */
export class DraftService implements IDraftService {
  /**
   * Get operation state for a specific draft
   * 
   * Checks if a draft has any operation in progress
   */
  getOperationState(draftId: string, state: DraftOperationState): boolean {
    return isDraftOperatingById(draftId, state);
  }

  /**
   * Check if any operation is in progress
   * 
   * Global check across all drafts
   */
  isOperating(state: DraftOperationState): boolean {
    return isDraftOperating(state);
  }

  /**
   * Build edit URL for a draft
   * 
   * Generates the URL for editing a draft
   */
  buildEditUrl(draftId: string): string {
    if (!draftValidationService.validateDraftId(draftId)) {
      throw new Error('Invalid draft ID');
    }
    return buildDraftEditUrl(draftId);
  }

  /**
   * Generate duplicate title
   * 
   * Creates a title for a duplicated draft
   */
  generateDuplicateTitle(originalTitle: string): string {
    return generateDuplicateTitle(originalTitle);
  }

  // ============================================================================
  // Delegated Methods (for convenience)
  // ============================================================================

  /**
   * Compute metadata for a story
   * Delegates to DraftMetadataService
   */
  computeMetadata = draftMetadataService.computeMetadata.bind(draftMetadataService);

  /**
   * Convert story to draft
   * Delegates to DraftMetadataService
   */
  storyToDraft = draftMetadataService.storyToDraft.bind(draftMetadataService);

  /**
   * Batch convert stories to drafts
   * Delegates to DraftMetadataService
   */
  storiesToDrafts = draftMetadataService.storiesToDrafts.bind(draftMetadataService);

  /**
   * Validate draft ID
   * Delegates to DraftValidationService
   */
  validateDraftId = draftValidationService.validateDraftId.bind(draftValidationService);

  /**
   * Validate create data
   * Delegates to DraftValidationService
   */
  validateCreateData = draftValidationService.validateCreateData.bind(draftValidationService);

  /**
   * Validate update data
   * Delegates to DraftValidationService
   */
  validateUpdateData = draftValidationService.validateUpdateData.bind(draftValidationService);

  /**
   * Check if draft can be published
   * Delegates to DraftValidationService
   */
  canPublish = draftValidationService.canPublish.bind(draftValidationService);
}

/**
 * Singleton instance of DraftService
 * Main entry point for draft operations
 * Reuse same instance across the application
 */
export const draftService = new DraftService();
