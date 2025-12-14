/**
 * Bookmark Repository
 *
 * Data access layer for story bookmark operations.
 * Refactored to use base abstractions and eliminate duplication.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import {
  incrementStoryBookmarks,
  decrementStoryBookmarks,
  checkRelationshipExists,
} from '../utils';
import {
  BOOKMARK_WITH_STORY_SELECT,
  type BookmarkWithStory,
  type NormalizedPaginationOptions,
} from '../types';
import { buildPaginatedQuery, transformNestedData } from '../core/queryBuilder';
import type { IToggleRepository, ICountRepository, ObservabilityContext } from '../core/interfaces';
import { withObservability } from '../core/observability';

// =============================================================================
// Bookmark Repository Implementation
// =============================================================================

/**
 * Bookmark Repository Class
 * Implements toggle and count repository interfaces
 */
export class BookmarkRepository implements IToggleRepository<string>, ICountRepository {
  constructor(private context: ObservabilityContext) {}

  getContext(): ObservabilityContext {
    return this.context;
  }

  /**
   * Check if bookmark exists
   */
  async checkExists(conditions: Record<string, unknown>): Promise<{ exists: boolean; id: string | null }> {
    return withObservability(
      this.context,
      'bookmark.checkExists',
      async () => {
        return checkRelationshipExists('story_bookmarks', conditions);
      }
    );
  }

  /**
   * Create bookmark
   */
  async create(data: Record<string, unknown>): Promise<string> {
    return withObservability(
      this.context,
      'bookmark.create',
      async () => {
        const supabase = await createClient();
        // Type assertion needed for Supabase strict typing
        const { data: result, error } = await supabase
          .from('story_bookmarks')
          .insert(data as any)
          .select('id')
          .single();

        if (error) {
          throw handleDatabaseError(error);
        }

        if (!result) {
          throw new Error('Failed to create bookmark');
        }

        return result.id;
      }
    );
  }

  /**
   * Delete bookmark
   */
  async delete(id: string): Promise<void> {
    return withObservability(
      this.context,
      'bookmark.delete',
      async () => {
        const supabase = await createClient();
        const { error } = await supabase
          .from('story_bookmarks')
          .delete()
          .eq('id', id);

        if (error) {
          throw handleDatabaseError(error);
        }
      }
    );
  }

  /**
   * Get bookmark count (not applicable for bookmarks, but required by interface)
   */
  async getCount(resourceId: string): Promise<number> {
    // Bookmarks don't have a count field on the story
    // This is handled by RPC functions
    return 0;
  }

  /**
   * Increment bookmark count
   */
  async increment(resourceId: string): Promise<void> {
    return withObservability(
      this.context,
      'bookmark.increment',
      async () => {
        await incrementStoryBookmarks(resourceId);
      }
    );
  }

  /**
   * Decrement bookmark count
   */
  async decrement(resourceId: string): Promise<void> {
    return withObservability(
      this.context,
      'bookmark.decrement',
      async () => {
        await decrementStoryBookmarks(resourceId);
      }
    );
  }
}

// =============================================================================
// Legacy Function Exports (for backward compatibility)
// =============================================================================

/**
 * Checks if a bookmark exists
 * @deprecated Use BookmarkRepository class instead
 */
export async function checkBookmarkExists(
  storyId: string,
  userId: string
): Promise<boolean> {
  const result = await checkRelationshipExists('story_bookmarks', {
    story_id: storyId,
    user_id: userId,
  });
  return result.exists;
}

/**
 * Gets the bookmark ID if it exists
 * @deprecated Use BookmarkRepository class instead
 */
export async function getBookmarkId(
  storyId: string,
  userId: string
): Promise<string | null> {
  const result = await checkRelationshipExists('story_bookmarks', {
    story_id: storyId,
    user_id: userId,
  });
  return result.id;
}

/**
 * Creates a bookmark
 * @deprecated Use BookmarkRepository class instead
 */
export async function createBookmark(storyId: string, userId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('story_bookmarks').insert({
    story_id: storyId,
    user_id: userId,
  });

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Deletes a bookmark
 * @deprecated Use BookmarkRepository class instead
 */
export async function deleteBookmark(bookmarkId: string): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from('story_bookmarks').delete().eq('id', bookmarkId);

  if (error) {
    throw handleDatabaseError(error);
  }
}

/**
 * Gets bookmarked stories for a user
 */
export async function getBookmarks(
  userId: string,
  options: NormalizedPaginationOptions
): Promise<BookmarkWithStory[]> {
  const supabase = await createClient();
  
  const query = supabase
    .from('story_bookmarks')
    .select(BOOKMARK_WITH_STORY_SELECT)
    .eq('user_id', userId);

  const builtQuery = buildPaginatedQuery(query, {
    pagination: options,
    orderBy: { column: 'created_at', ascending: false },
  });

  const { data, error } = await builtQuery;

  if (error) {
    throw handleDatabaseError(error);
  }

  return transformNestedData(data, (bookmark: any) => ({
    ...bookmark,
    story: bookmark.stories,
  })) as BookmarkWithStory[];
}

/**
 * Increments bookmark count for a story
 * @deprecated Use BookmarkRepository class instead
 */
export async function incrementBookmarkCount(storyId: string): Promise<void> {
  await incrementStoryBookmarks(storyId);
}

/**
 * Decrements bookmark count for a story
 * @deprecated Use BookmarkRepository class instead
 */
export async function decrementBookmarkCount(storyId: string): Promise<void> {
  await decrementStoryBookmarks(storyId);
}
