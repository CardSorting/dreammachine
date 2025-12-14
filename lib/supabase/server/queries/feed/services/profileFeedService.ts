/**
 * Profile Feed Service
 *
 * Business logic for profile-related feed operations.
 */

import { fetchPublicProfile } from '../repositories/profileRepository';
import type { ProfileRow } from '../types';

// =============================================================================
// Public Profile Functions
// =============================================================================

/**
 * Gets a public profile by user ID
 *
 * @param userId - User ID
 * @returns Profile data or null if not found
 */
export async function getPublicProfile(userId: string): Promise<ProfileRow | null> {
  return fetchPublicProfile(userId);
}
