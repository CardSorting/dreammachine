/**
 * Profile Service
 * 
 * Server-side profile operations
 */

import 'server-only';
import { getCurrentUser } from '@/lib/auth/server';
import { select, update, insert } from '../query-builder';
import { getProfileById } from '../queries/profiles';
import type { Profile } from '../types';

/**
 * Get profile by user ID (server-side)
 */
export async function getProfileByIdServer(userId: string): Promise<Profile | null> {
  const profiles = await select<Profile>('profiles', { user_id: userId }, { limit: 1 });
  return profiles[0] || null;
}

/**
 * Get current user's profile (server-side)
 */
export async function getCurrentProfileServer(): Promise<Profile | null> {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }
  return getProfileByIdServer(user.id);
}

/**
 * Update profile (server-side)
 */
export async function updateProfileServer(
  updates: {
    full_name?: string | null;
    username?: string | null;
    bio?: string | null;
    avatar_url?: string | null;
  }
): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }

  const updated = await update<Profile>(
    'profiles',
    {
      ...updates,
      updated_at: new Date(),
    },
    { user_id: user.id }
  );

  return updated;
}

/**
 * Create profile (server-side)
 */
export async function createProfileServer(
  userId: string,
  data: {
    full_name?: string | null;
    username?: string | null;
    bio?: string | null;
    avatar_url?: string | null;
  }
): Promise<Profile> {
  const profile = await insert<Profile>('profiles', {
    user_id: userId,
    full_name: data.full_name || null,
    username: data.username || null,
    bio: data.bio || null,
    avatar_url: data.avatar_url || null,
    created_at: new Date(),
    updated_at: null,
  });

  return profile;
}

