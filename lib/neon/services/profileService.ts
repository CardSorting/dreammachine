/**
 * Profile service for NeonDB
 */

import { getCurrentProfile, updateProfile, getProfileById } from '../queries/profiles';
import { requireUserId } from '../auth/session';
import type { Profile, ProfileUpdate } from '../types';

/**
 * Get current user's profile
 */
export async function getCurrentProfileServer(): Promise<Profile | null> {
  return getCurrentProfile();
}

/**
 * Get profile by ID
 */
export async function getProfileByIdServer(userId: string): Promise<Profile | null> {
  return getProfileById(userId);
}

/**
 * Update current user's profile
 */
export async function updateProfileServer(updates: ProfileUpdate): Promise<Profile> {
  return updateProfile(updates);
}
