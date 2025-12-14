/**
 * Draft Service Module
 * 
 * Centralized draft management services
 * Exports all public APIs for draft operations
 * 
 * @module services/draft
 */

// Services
export { DraftService, draftService } from './DraftService';
export { DraftMetadataService, draftMetadataService } from './DraftMetadataService';
export { DraftValidationService, draftValidationService } from './DraftValidationService';

// Types
export type {
  DraftStatus,
  DraftMetadata,
  DraftWithMetadata,
  DraftQueryOptions,
  DraftOperationState,
  DraftOperation,
  DraftOperationResult,
  DraftUpdateData,
  DraftCreateData,
  IDraftMetadataService,
  IDraftValidationService,
  IDraftService,
  DraftListResult,
  DraftVisibilityResult,
} from './types';

// Constants
export { DRAFT_MESSAGES, DEFAULT_DRAFT_QUERY_OPTIONS, DRAFT_ROUTES } from './constants';

// Utilities
export {
  isDraftOperating,
  isDraftOperatingById,
  createInitialOperationState,
  setOperationState,
  buildDraftEditUrl,
  parseStoryIdFromUrl,
  generateDuplicateTitle,
  validateDraftTitle,
  getStatusLabel,
  isStatusReady,
  isStatusPublished,
  validateDraftId,
  sanitizeDraftId,
  filterDraftsByStatus,
  sortDraftsByDate,
} from './utils';
