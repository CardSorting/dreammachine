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
  userId: string;
  title: string;
  styleId?: string | null;
  audioId?: string | null;
}

/**
 * Story page data for database insertion
 */
export interface StoryPageInsertData {
  storyId: string;
  pageNumber: number;
  slideTitle?: string | null;
  narration: string;
  imagePrompt: string;
  imageData?: string | null;
  startTime?: number | null;
}

/**
 * Result of story creation
 */
export interface CreateStoryResult {
  storyId: string;
  storyRecord: any;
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
      style_id: data.styleId || null,
      audio_id: data.audioId || null,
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
      slide_title: page.slideTitle || null,
      narration: page.narration,
      image_prompt: page.imagePrompt,
      image_data: page.imageData || null,
      start_time: page.startTime || null,
    }));

    const { error: pagesError } = await supabase
      .from('story_pages')
      .insert(pagesData);

    if (pagesError) {
      throw new Error(`Failed to save story pages: ${pagesError.message}`);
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
    const supabase = await createClient();

    const { error } = await supabase
      .from('story_pages')
      .update({ image_data: imageUrl })
      .eq('story_id', storyId)
      .eq('page_number', pageNumber);

    if (error) {
      throw new Error(`Failed to update page image: ${error.message}`);
    }
  }
}

/**
 * Factory function to create a StoryRepository instance
 */
export function createStoryRepository(): IStoryRepository {
  return new StoryRepository();
}
