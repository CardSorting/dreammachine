/**
 * Story Repository
 * Handles all database operations for stories
 * Follows Repository pattern for better testability and separation of concerns
 */

import { insert } from '@/lib/neon/query-builder';
import type { Story, StoryPage } from '@/types';
import type { Story as StoryRow } from '@/lib/neon/types';

/**
 * Story data for database insertion
 */
export interface StoryInsertData {
  readonly userId: string;
  readonly title: string;
  readonly styleId?: string | null;
  readonly audioId?: string | null;
}

/**
 * Story page data for database insertion
 */
export interface StoryPageInsertData {
  readonly storyId: string;
  readonly pageNumber: number;
  readonly slideTitle?: string | null;
  readonly narration: string;
  readonly imagePrompt: string;
  readonly imageData?: string | null;
  readonly startTime?: number | null;
}

/**
 * Result of story creation
 */
export interface CreateStoryResult {
  readonly storyId: string;
  readonly storyRecord: any;
}

/**
 * Story Repository Interface
 */
export interface IStoryRepository {
  createStory(data: StoryInsertData): Promise<CreateStoryResult>;
  createStoryPages(pages: StoryPageInsertData[]): Promise<void>;
  updatePageImage(storyId: string, pageNumber: number, imageUrl: string): Promise<void>;
}

/**
 * Story Repository Implementation
 */
export class StoryRepository implements IStoryRepository {
  /**
   * Create a new story record
   */
  async createStory(data: StoryInsertData): Promise<CreateStoryResult> {
    const storyData = {
      user_id: data.userId,
      title: data.title,
      style_id: data.styleId ?? null,
      audio_id: data.audioId ?? null,
      is_public: false,
      has_video: false,
      view_count: 0,
      like_count: 0,
      comment_count: 0,
      bookmark_count: 0,
      video_views: 0,
    };

    const storyRecord = await insert<StoryRow>('stories', storyData);

    if (!storyRecord?.id) {
      throw new Error('Failed to get story ID after creation');
    }

    return {
      storyId: storyRecord.id,
      storyRecord,
    };
  }

  /**
   * Create story pages in bulk
   * No-op: story_pages table was removed - videos don't have pages
   */
  async createStoryPages(pages: StoryPageInsertData[]): Promise<void> {
    // Videos don't have pages, so this is a no-op
  }

  /**
   * Update a page's image URL
   * No-op: story_pages table was removed - videos don't have pages
   */
  async updatePageImage(
    storyId: string,
    pageNumber: number,
    imageUrl: string
  ): Promise<void> {
    // Videos don't have pages, so this is a no-op
  }
}

