/**
 * Profile Repository
 *
 * Data access layer for profile-related queries in feed context.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { DB_ERROR_CODES } from '../constants';
import type { ProfileRow } from '../types';

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Fetches a public profile by user ID
 *
 * @param userId - User ID to fetch
 * @returns Profile data or null if not found
 */
export async function fetchPublicProfile(userId: string): Promise<ProfileRow | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === DB_ERROR_CODES.NOT_FOUND) {
      return null;
    }
    throw handleDatabaseError(error);
  }

  return data;
}

/**
 * Fetches multiple profiles by user IDs
 *
 * @param userIds - Array of user IDs
 * @returns Map of user ID to profile
 */
export async function fetchProfilesByIds(
  userIds: string[]
): Promise<Map<string, ProfileRow>> {
  if (userIds.length === 0) {
    return new Map();
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .in('id', userIds);

  if (error) {
    throw handleDatabaseError(error);
  }

  const profileMap = new Map<string, ProfileRow>();
  (data ?? []).forEach((profile) => {
    profileMap.set(profile.id, profile);
  });

  return profileMap;
}
