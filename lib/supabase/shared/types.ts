/**
 * Shared type definitions for Supabase operations
 * 
 * These types are used by both client and server code to ensure consistency.
 */

import type { Database } from '../types';

/**
 * Database row types
 */
export type StoryRow = Database['public']['Tables']['stories']['Row'];
export type StoryPageRow = Database['public']['Tables']['story_pages']['Row'];
export type StoryInsert = Database['public']['Tables']['stories']['Insert'];
export type StoryUpdate = Database['public']['Tables']['stories']['Update'];
export type StoryPageInsert = Database['public']['Tables']['story_pages']['Insert'];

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

