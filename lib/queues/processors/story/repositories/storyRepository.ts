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
   */
  async createStoryPages(pages: StoryPageInsertData[]): Promise<void> {
    const supabase = await createClient();

    const pagesData = pages.map((page) => ({
      story_id: page.storyId,
      page_number: page.pageNumber,
      slide_title: page.slideTitle ?? null,
      narration: page.narration,
      image_prompt: page.imagePrompt,
      image_data: page.imageData ?? null,
      start_time: page.startTime ?? null,
    }));

    // story_pages table was removed - videos don't have pages
    // Skip page creation for videos
    if (pagesData.length > 0) {
      try {
        const { error: pagesError } = await supabase
          .from('story_pages')
          .insert(pagesData);

        if (pagesError) {
          // Ignore error if table doesn't exist (expected for videos)
          console.warn('Could not save story pages (expected for videos):', pagesError.message);
        }
      } catch (error) {
        // Ignore error if table doesn't exist (expected for videos)
        console.warn('Could not save story pages (expected for videos):', error);
      }
    }
  }

  /**
   * Update a page's image URL
   */
  async updatePageImage(
    storyId: string,
    pageNumber: number,
    imageUrl: string
  ): Promise<void> {
    // story_pages table was removed - videos don't have pages
    // No-op for videos
    console.warn('updatePageImage called but story_pages table was removed (expected for videos)');
  }
}

