/**
 * Database Types
 * 
 * TypeScript types for database schema
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  username: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: Date;
  updated_at: Date | null;
}

export interface Story {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  audio_url: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  style: string | null;
  is_public: boolean;
  created_at: Date;
  updated_at: Date | null;
}

export interface StoryPage {
  id: string;
  story_id: string;
  page_number: number;
  image_url: string | null;
  text: string | null;
  created_at: Date;
}

export interface GeminiUsageInsert {
  user_id: string;
  call_type: 'text' | 'audio';
  tokens_used: number;
  metadata: Json;
  created_at?: Date;
}

