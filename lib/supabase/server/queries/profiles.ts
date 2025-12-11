/**
 * Reusable query builders for profiles
 * 
 * This module provides type-safe query builders for profile operations.
 * All queries use the server Supabase client and respect Row Level Security (RLS) policies.
 */

import { createClient } from '@/lib/supabase/server';
import { getServerUser, requireServerUserId } from '../../auth/server';
import { DatabaseError, NotFoundError, handleDatabaseError } from '../../errors';
import type { Database } from '../../types';

type Profile = Database['public']['Tables']['profiles']['Row'];
type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

/**
 * Get the current user's profile
 * 
 * @returns User profile, or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getCurrentProfile();
 * ```
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();

  const userId = await requireServerUserId();

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Profile not found
    }
    throw handleDatabaseError(error);
  }

  return data;
}

/**
 * Get a profile by user ID
 * 
 * @param userId - User ID
 * @returns Profile, or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getProfileById(userId);
 * ```
 */
export async function getProfileById(userId: string): Promise<Profile | null> {
  const supabase = await createClient();

  // Users can only view their own profile
  const { user } = await getServerUser();
  if (!user || user.id !== userId) {
    throw new DatabaseError('Access denied');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Profile not found
    }
    throw handleDatabaseError(error);
  }

  return data;
}

/**
 * Update the current user's profile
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
  const supabase = await createClient();

  const userId = await requireServerUserId();

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    throw handleDatabaseError(error);
  }

  if (!data) {
    throw new NotFoundError('Profile not found', 'profile', userId);
  }

  return data;
}

/**
 * Check if a username is available (case-insensitive)
 * 
 * @param username - Username to check
 * @param excludeUserId - User ID to exclude from check (for updates)
 * @returns True if username is available, false if taken
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const isAvailable = await isUsernameAvailable('johndoe');
 * ```
 */
export async function isUsernameAvailable(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const supabase = await createClient();

  // Case-insensitive check
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username')
    .ilike('username', username)
    .limit(1);

  if (error) {
    throw handleDatabaseError(error);
  }

  // If no results, username is available
  if (!data || data.length === 0) {
    return true;
  }

  // If checking for update and it's the same user, it's available
  if (excludeUserId && data[0].id === excludeUserId) {
    return true;
  }

  // Username is taken
  return false;
}

/**
 * Get profile by email (for admin operations)
 * Note: This should only be used with admin client
 * 
 * @param email - Email address
 * @returns Profile, or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * // Only use with admin client
 * const profile = await getProfileByEmail(email);
 * ```
 */
export async function getProfileByEmail(
  email: string
): Promise<Profile | null> {
  const supabase = await createClient();

  const { user } = await getServerUser();
  if (!user) {
    throw new DatabaseError('User not authenticated');
  }

  // Users can only search their own email
  if (user.email !== email) {
    throw new DatabaseError('Access denied');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('email', email)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return null; // Profile not found
    }
    throw handleDatabaseError(error);
  }

  return data;
}
