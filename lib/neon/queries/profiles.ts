/**
 * Profile queries for NeonDB
 */

import { select, selectOne, insert, update as updateRow } from '../query-builder';
import { requireUserId, getUserId } from '../auth/server';
import type { Profile, ProfileInsert, ProfileUpdate } from '../types';

/**
 * Get current user's profile
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  const userId = await getUserId();
  if (!userId) {
    return null;
  }
  return getProfileById(userId);
}

/**
 * Get profile by ID
 */
export async function getProfileById(id: string): Promise<Profile | null> {
  return selectOne<Profile>('profiles', ['*'], { id });
}

/**
 * Get profile by email
 */
export async function getProfileByEmail(email: string): Promise<Profile | null> {
  return selectOne<Profile>('profiles', ['*'], { email });
}

/**
 * Get profile by username
 */
export async function getProfileByUsername(username: string): Promise<Profile | null> {
  return selectOne<Profile>('profiles', ['*'], { username });
}

/**
 * Update current user's profile
 */
export async function updateProfile(data: ProfileUpdate): Promise<Profile> {
  const userId = await requireUserId();
  const updated = await updateRow<Profile>('profiles', data, { id: userId });
  if (!updated) {
    throw new Error('Failed to update profile');
  }
  return updated;
}

/**
 * Check if username is available
 */
export async function isUsernameAvailable(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const existing = await getProfileByUsername(username);
  if (!existing) return true;
  if (excludeUserId && existing.id === excludeUserId) return true;
  return false;
}

/**
 * Create a new profile
 */
export async function createProfile(data: ProfileInsert): Promise<Profile> {
  return insert<Profile>('profiles', data);
}
