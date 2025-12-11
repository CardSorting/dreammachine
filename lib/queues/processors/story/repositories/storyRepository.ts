/**
 * Story Repository
 * Handles all database operations for stories
 * Follows Repository pattern for better testability and separation of concerns
 */

import { createClient } from '@/lib/supabase/server';
import type { Story, StoryPage } from '@/types';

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
    const supabase = await createClient();

    const storyData = {
      user_id: data.userId,
      title: data.title,
      style_id: data.styleId ?? null,
      audio_id: data.audioId ?? null,
    };

    const { data: storyRecord, error: storyError } = await supabase
      .from('stories')
      .insert(storyData)
      .select()
      .single();

    if (storyError) {
      throw new Error(`Failed to create story: ${storyError.message}`);
    }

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

