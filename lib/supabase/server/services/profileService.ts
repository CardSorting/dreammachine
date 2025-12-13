/**
 * Profile service for managing user profiles (server-side)
 * 
 * This service provides server-side operations for fetching and updating user profiles.
 * These functions use the server Supabase client and can only be used in Server Components,
 * Server Actions, and Route Handlers.
 * 
 * Uses shared profile operations to eliminate code duplication with client services.
 */

import { createClient } from '../../server';
import { getServerUser } from '../../auth/server';
import { DatabaseError } from '../../errors';
import {
  getProfileByIdOperation,
  updateProfileOperation,
} from '../../shared/core/profileOperations';
import type { Database } from '../../types';
import type { Profile } from '../../auth/types';

type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

/**
 * Get the current user's profile (server-side)
 * 
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getCurrentProfileServer();
 * ```
 */
export async function getCurrentProfileServer(): Promise<Profile | null> {
  const supabase = await createClient();
  const { user } = await getServerUser();
  
  if (!user) {
    return null;
  }

  return getProfileByIdOperation(supabase, user.id);
}

/**
 * Get profile by user ID (server-side)
 * 
 * @param userId - User ID
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * @throws {PermissionError} If user doesn't have access
 * 
 * @example
 * ```ts
 * const profile = await getProfileByIdServer(userId);
 * ```
 */
export async function getProfileByIdServer(userId: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { user } = await getServerUser();
  
  // Users can only view their own profile
  if (!user || user.id !== userId) {
    throw new DatabaseError('Access denied');
  }

  return getProfileByIdOperation(supabase, userId);
}

/**
 * Update the current user's profile (server-side)
 * 
 * @param updates - Profile updates
 * @returns Updated profile
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If profile not found
 * 
 * @example
 * ```ts
 * const updated = await updateProfileServer({ full_name: 'John Doe' });
 * ```
 */
export async function updateProfileServer(
  updates: ProfileUpdate
): Promise<Profile> {
  const supabase = await createClient();
  const { user } = await getServerUser();
  
  if (!user) {
    throw new DatabaseError('User not authenticated');
  }

  return updateProfileOperation(supabase, user.id, updates);
}
