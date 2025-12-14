/**
 * Shared type definitions for Supabase operations
 * 
 * These types are used by both client and server code to ensure consistency.
 */

import type { Database } from '../types';

// Re-export client interface types
export type { TypedSupabaseClient, SupabaseClientFactory, ClientContext } from './types/client';

/**
 * Database row types
 */
export type StoryRow = Database['public']['Tables']['stories']['Row'];
// StoryPageRow type removed - story_pages table was dropped (videos don't have pages)
// Using a minimal type for compatibility
export type StoryPageRow = {
  page_number: number;
  slide_title: string | null;
  narration: string;
  image_prompt: string;
  image_data: string | null;
  start_time: number | null;
};
export type StoryInsert = Database['public']['Tables']['stories']['Insert'];
export type StoryUpdate = Database['public']['Tables']['stories']['Update'];
// StoryPageInsert type removed - story_pages table was dropped (videos don't have pages)
// Using a minimal type for compatibility
export type StoryPageInsert = {
  page_number: number;
  slide_title?: string | null;
  narration: string;
  image_prompt: string;
  image_data?: string | null;
  start_time?: number | null;
};

/**
 * Query options for story queries
 */
export interface StoryQueryOptions {
  limit?: number;
  offset?: number;
  orderBy?: keyof StoryRow;
  orderDirection?: 'asc' | 'desc';
}

/**
 * Result type for story with pages query
 */
export interface StoryWithPagesResult {
  story: StoryRow;
  pages: StoryPageRow[];
}

