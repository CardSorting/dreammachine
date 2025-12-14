/**
 * Server Actions Index
 * 
 * Centralized exports for all server actions.
 * Import from this file for cleaner imports.
 * 
 * @module app/actions
 * 
 * @example
 * ```tsx
 * import { 
 *   getDraftsAction, 
 *   publishDraftAction,
 *   uploadStoryVideoAction 
 * } from '@/app/actions';
 * ```
 */

// ============================================================================
// Types
// ============================================================================

export type {
  ActionResult,
  SingleItemResult,
  ListResult,
  CreateResult,
  MutationResult,
  DraftStatus,
  DraftMetadata,
  DraftWithMetadata,
  DraftQueryOptions,
  PublishDraftResult,
  VideoData,
  VideoUploadData,
  VideoUploadResult,
} from './types';

export { success, failure, createdWithId, listResult } from './types';

// ============================================================================
// Draft Actions
// ============================================================================

export {
  // Query actions
  getDraftsAction,
  getDraftAction,
  // Mutation actions
  createDraftAction,
  updateDraftAction,
  deleteDraftAction,
  duplicateDraftAction,
  // Visibility actions
  publishDraftAction,
  unpublishDraftAction,
  toggleDraftVisibilityAction,
  // Composite actions
  saveDraftAction,
  // Legacy compatibility
  getUserDraftsAction,
} from './drafts';

// ============================================================================
// Video Actions
// ============================================================================

export {
  uploadStoryVideoAction,
  uploadVideoAction,
  incrementVideoViewsAction,
  getUserVideosAction,
  getVideoByIdAction,
  getVideosAction,
  type VideoQueryOptions,
} from './videos';

// ============================================================================
// Story Actions (Legacy - use Draft actions for new code)
// ============================================================================

export {
  saveStoryAction,
  deleteStoryAction,
  getStoryAction,
  getUserStoriesAction,
  getPublicStoriesAction,
  toggleStoryVisibilityAction,
  incrementStoryViewsAction,
  duplicateStoryAction,
  uploadAudioAction,
  uploadAudioBlobAction,
} from './stories';

// ============================================================================
// Video Generation Actions
// ============================================================================

export {
  generateVideoFromAudioAction,
  type StoryGenerationActionResult,
} from './video-generation';
