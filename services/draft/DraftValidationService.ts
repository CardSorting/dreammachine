/**
 * Draft Validation Service
 * 
 * Handles validation logic for draft operations
 * Centralized validation following single responsibility principle
 * 
 * @module services/draft/DraftValidationService
 */

import type { Story } from '@/types';
import type {
  IDraftValidationService,
  DraftCreateData,
  DraftUpdateData,
} from './types';
import {
  validateDraftId as validateId,
  validateDraftTitle,
} from './utils';
import { DRAFT_MESSAGES } from './constants';

/**
 * Service for validating draft operations
 * Ensures data integrity before operations
 */
export class DraftValidationService implements IDraftValidationService {
  /**
   * Validate draft ID
   * 
   * Ensures ID is present and in valid format
   */
  validateDraftId(draftId: string | null | undefined): boolean {
    return validateId(draftId);
  }

  /**
   * Validate draft create data
   * 
   * Checks required fields and constraints
   */
  validateCreateData(data: Partial<DraftCreateData>): { valid: boolean; error?: string } {
    // Title is required
    if (!data.title || data.title.trim().length === 0) {
      return { valid: false, error: DRAFT_MESSAGES.titleRequired };
    }

    // Validate title format
    const titleValidation = validateDraftTitle(data.title);
    if (!titleValidation.valid) {
      return titleValidation;
    }

    return { valid: true };
  }

  /**
   * Validate draft update data
   * 
   * Validates update fields (all optional but must be valid if provided)
   */
  validateUpdateData(data: Partial<DraftUpdateData>): { valid: boolean; error?: string } {
    // If title is provided, validate it
    if (data.title !== undefined) {
      if (data.title.trim().length === 0) {
        return { valid: false, error: DRAFT_MESSAGES.titleRequired };
      }

      const titleValidation = validateDraftTitle(data.title);
      if (!titleValidation.valid) {
        return titleValidation;
      }
    }

    return { valid: true };
  }

  /**
   * Check if draft can be published
   * 
   * Validates that draft has required data for publishing
   */
  canPublish(story: Story): { canPublish: boolean; reason?: string } {
    // Must have video to publish
    if (!story.hasVideo || !story.videoUrl) {
      return {
        canPublish: false,
        reason: DRAFT_MESSAGES.cannotPublishIncomplete,
      };
    }

    return { canPublish: true };
  }

  /**
   * Validate draft exists (basic check)
   * 
   * Checks if story has required fields
   */
  validateDraftExists(story: Story | null | undefined): boolean {
    return story !== null && story !== undefined && story.id !== undefined;
  }

  /**
   * Check if draft can be duplicated
   * 
   * Validates draft exists and can be duplicated
   */
  canDuplicate(story: Story | null | undefined): { canDuplicate: boolean; error?: string } {
    if (!this.validateDraftExists(story)) {
      return {
        canDuplicate: false,
        error: DRAFT_MESSAGES.draftNotFound,
      };
    }

    return { canDuplicate: true };
  }

  /**
   * Check if draft can be deleted
   * 
   * Validates draft exists and can be deleted
   */
  canDelete(story: Story | null | undefined): { canDelete: boolean; error?: string } {
    if (!this.validateDraftExists(story)) {
      return {
        canDelete: false,
        error: DRAFT_MESSAGES.draftNotFound,
      };
    }

    return { canDelete: true };
  }
}

/**
 * Singleton instance of DraftValidationService
 * Reuse same instance across the application
 */
export const draftValidationService = new DraftValidationService();
