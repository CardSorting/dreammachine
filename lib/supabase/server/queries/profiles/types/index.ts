/**
 * Profile Module Types
 *
 * Centralized type definitions for all profile-related operations.
 * Follows interface segregation principle with focused, composable types.
 */

import type { Database } from '../../../../types';

// =============================================================================
// Database Types
// =============================================================================

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

// =============================================================================
// Domain Types
// =============================================================================

/**
 * Profile query result with optional metadata
 */
export interface ProfileQueryResult extends ProfileRow {
  // Can be extended with additional computed fields
}

/**
 * Username availability check result
 */
export interface UsernameAvailabilityResult {
  available: boolean;
  existingUserId?: string;
}

// =============================================================================
// Query Select Strings (for DRY queries)
// =============================================================================

/**
 * Standard profile select for all queries
 * Used across all profile queries to ensure consistency
 */
export const PROFILE_SELECT = `
  id,
  email,
  full_name,
  username,
  avatar_url,
  bio,
  follower_count,
  following_count,
  story_count,
  created_at,
  updated_at
` as const;

/**
 * Minimal profile select for availability checks
 */
export const PROFILE_MINIMAL_SELECT = `
  id,
  username
` as const;
