'use server';

/**
 * Draft Management Server Actions
 * 
 * Centralized draft management following DRY principles.
 * Provides a single source of truth for all draft-related operations.
 * 
 * @module app/actions/drafts
 */

import { requireServerUserId } from '@/lib/supabase/auth/server';
import { getErrorMessage } from '@/lib/supabase/errors';
import * as storyService from '@/lib/supabase/server/services/storyService';
import { revalidatePath } from 'next/cache';
import type { Story } from '@/types';
import type {
  ActionResult,
  CreateResult,
  MutationResult,
  ListResult,
  PublishDraftResult,
  DraftWithMetadata,
  DraftMetadata,
  DraftStatus,
  DraftQueryOptions,
  success,
  failure,
} from './types';

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Compute draft status from story data
 */
function computeDraftStatus(story: Story): DraftStatus {
  if (story.isPublic) return 'published';
  if (story.hasVideo && story.videoUrl) return 'ready';
  if (story.audioId) return 'incomplete';
  return 'incomplete';
}

/**
 * Compute draft metadata from story data
 */
function computeDraftMetadata(story: Story): DraftMetadata {
  return {
    status: computeDraftStatus(story),
    hasVideo: Boolean(story.hasVideo && story.videoUrl),
    hasAudio: Boolean(story.audioId),
    hasThumbnail: Boolean(story.videoThumbnailUrl),
    lastModified: story.updatedAt || story.createdAt || new Date().toISOString(),
    createdAt: story.createdAt || new Date().toISOString(),
  };
}

/**
 * Convert story to draft with metadata
 */
function storyToDraftWithMetadata(story: Story): DraftWithMetadata {
  return {
    id: story.id!,
    title: story.title,
    styleId: story.styleId,
    audioId: story.audioId,
    videoUrl: story.videoUrl,
    videoThumbnailUrl: story.videoThumbnailUrl,
    metadata: computeDraftMetadata(story),
  };
}

/**
 * Revalidate draft-related paths
 */
function revalidateDraftPaths(): void {
  revalidatePath('/feed');
  revalidatePath('/profile');
}

// ============================================================================
// Query Actions
// ============================================================================

/**
 * Get all drafts for the authenticated user
 * 
 * @param options - Query options for filtering and pagination
 * @returns List of drafts with metadata
 */
export async function getDraftsAction(
  options: DraftQueryOptions = {}
): Promise<ListResult<DraftWithMetadata>> {
  try {
    await requireServerUserId();
    
    const { limit = 50, offset = 0, sortBy = 'newest' } = options;
    
    const stories = await storyService.getDraftStories({
      limit,
      offset,
      orderBy: 'created_at',
      orderDirection: sortBy === 'oldest' ? 'asc' : 'desc',
    });

    const drafts = stories.map(storyToDraftWithMetadata);

    // Filter by status if specified
    const filteredDrafts = options.status
      ? drafts.filter(d => d.metadata.status === options.status)
      : drafts;

    return {
      success: true,
      data: filteredDrafts,
      total: filteredDrafts.length,
    };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error), data: [] };
  }
}

/**
 * Get a single draft by ID
 * 
 * @param draftId - Draft ID
 * @returns Draft with metadata or null
 */
export async function getDraftAction(
  draftId: string
): Promise<ActionResult<DraftWithMetadata | null>> {
  try {
    await requireServerUserId();
    
    const story = await storyService.getStoryById(draftId);
    
    if (!story) {
      return { success: true, data: null };
    }

    return {
      success: true,
      data: storyToDraftWithMetadata(story),
    };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

// ============================================================================
// Mutation Actions
// ============================================================================

/**
 * Create a new draft
 * 
 * @param data - Draft data
 * @returns Created draft ID
 */
export async function createDraftAction(data: {
  title: string;
  styleId?: string;
  audioId?: string;
}): Promise<CreateResult> {
  try {
    await requireServerUserId();

    const draftId = await storyService.createStory({
      title: data.title,
      styleId: data.styleId,
      audioId: data.audioId,
      pages: [], // Videos don't have pages
    });

    revalidateDraftPaths();

    return { success: true, data: { id: draftId } };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Update an existing draft
 * 
 * @param draftId - Draft ID
 * @param updates - Draft updates
 * @returns Success result
 */
export async function updateDraftAction(
  draftId: string,
  updates: {
    title?: string;
    styleId?: string;
    audioId?: string;
  }
): Promise<MutationResult> {
  try {
    await requireServerUserId();

    await storyService.updateStory(draftId, updates);
    revalidateDraftPaths();

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Delete a draft
 * 
 * @param draftId - Draft ID
 * @returns Success result
 */
export async function deleteDraftAction(draftId: string): Promise<MutationResult> {
  try {
    await requireServerUserId();

    await storyService.deleteStory(draftId);
    revalidateDraftPaths();

    return { success: true };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Duplicate a draft
 * 
 * @param draftId - Draft ID to duplicate
 * @returns New draft ID
 */
export async function duplicateDraftAction(draftId: string): Promise<CreateResult> {
  try {
    await requireServerUserId();

    const originalStory = await storyService.getStoryById(draftId);
    if (!originalStory) {
      return { success: false, error: 'Draft not found' };
    }

    const newTitle = `${originalStory.title} (Copy)`;
    const newDraftId = await storyService.createStory({
      title: newTitle,
      styleId: originalStory.styleId,
      audioId: originalStory.audioId,
      pages: [],
    });

    revalidateDraftPaths();

    return { success: true, data: { id: newDraftId } };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

// ============================================================================
// Visibility Actions
// ============================================================================

/**
 * Publish a draft (make it public)
 * 
 * @param draftId - Draft ID
 * @returns Success result with visibility status
 */
export async function publishDraftAction(draftId: string): Promise<PublishDraftResult> {
  try {
    await requireServerUserId();

    await storyService.toggleStoryVisibility(draftId, true);
    revalidateDraftPaths();

    return { success: true, data: { id: draftId, isPublic: true } };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Unpublish a draft (make it private)
 * 
 * @param draftId - Draft ID
 * @returns Success result with visibility status
 */
export async function unpublishDraftAction(draftId: string): Promise<PublishDraftResult> {
  try {
    await requireServerUserId();

    await storyService.toggleStoryVisibility(draftId, false);
    revalidateDraftPaths();

    return { success: true, data: { id: draftId, isPublic: false } };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

/**
 * Toggle draft visibility
 * 
 * @param draftId - Draft ID
 * @param isPublic - Whether to make public
 * @returns Success result with visibility status
 */
export async function toggleDraftVisibilityAction(
  draftId: string,
  isPublic: boolean
): Promise<PublishDraftResult> {
  return isPublic ? publishDraftAction(draftId) : unpublishDraftAction(draftId);
}

// ============================================================================
// Composite Actions
// ============================================================================

/**
 * Save draft and optionally publish it
 * Useful for "Save and Publish" workflow
 * 
 * @param draftId - Draft ID
 * @param updates - Draft updates
 * @param publish - Whether to publish after saving
 * @returns Success result
 */
export async function saveDraftAction(
  draftId: string | null,
  data: {
    title: string;
    styleId?: string;
    audioId?: string;
  },
  publish: boolean = false
): Promise<CreateResult> {
  try {
    await requireServerUserId();

    let finalDraftId: string;

    if (draftId) {
      // Update existing draft
      await storyService.updateStory(draftId, data);
      finalDraftId = draftId;
    } else {
      // Create new draft
      finalDraftId = await storyService.createStory({
        ...data,
        pages: [],
      });
    }

    // Publish if requested
    if (publish) {
      await storyService.toggleStoryVisibility(finalDraftId, true);
    }

    revalidateDraftPaths();

    return { success: true, data: { id: finalDraftId } };
  } catch (error: unknown) {
    return { success: false, error: getErrorMessage(error) };
  }
}

// ============================================================================
// Legacy compatibility exports
// ============================================================================

/**
 * @deprecated Use getDraftsAction instead
 */
export async function getUserDraftsAction(): Promise<{ stories: Story[]; error: string | null }> {
  try {
    const stories = await storyService.getDraftStories();
    return { stories, error: null };
  } catch (error: unknown) {
    return { stories: [], error: getErrorMessage(error) };
  }
}
