'use client';

/**
 * Profile service for managing user profiles (client-side)
 * 
 * This service provides client-side operations for fetching and updating user profiles.
 * Uses shared profile operations to eliminate code duplication with server services.
 */

import { createClient } from '../../client';
import { DatabaseError } from '../../errors';
import {
  getProfileByIdOperation,
  updateProfileOperation,
} from '../../shared/core/profileOperations';
import type { Database } from '../../types';
import type { Profile } from '../../auth/types';

type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

/**
 * Get the current user's profile (client-side)
 * 
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getCurrentProfile();
 * ```
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return null;
  }

  return getProfileByIdOperation(supabase, user.id);
}

/**
 * Get profile by user ID (client-side)
 * 
 * @param userId - User ID
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getProfileById(userId);
 * ```
 */
export async function getProfileById(userId: string): Promise<Profile | null> {
  const supabase = createClient();
  return getProfileByIdOperation(supabase, userId);
}

/**
 * Update the current user's profile (client-side)
 * 
 * @param updates - Profile updates
 * @returns Updated profile
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If profile not found
 * 
 * @example
 * ```ts
 * const updated = await updateProfile({ full_name: 'John Doe' });
 * ```
 */
export async function updateProfile(
  updates: ProfileUpdate
): Promise<Profile> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    throw new DatabaseError('User not authenticated');
  }

  return updateProfileOperation(supabase, user.id, updates);
}
