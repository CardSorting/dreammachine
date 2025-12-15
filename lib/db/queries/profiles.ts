/**
 * Profile Queries
 * 
 * Database queries for profile operations
 */

import { select, execute } from '../query-builder';
import type { Profile } from '../types';

/**
 * Get profile by user ID
 */
export async function getProfileById(userId: string): Promise<Profile | null> {
  const profiles = await select<Profile>('profiles', { user_id: userId }, { limit: 1 });
  return profiles[0] || null;
}

/**
 * Check if username is available
 */
export async function isUsernameAvailable(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const lowerUsername = username.toLowerCase().trim();
  
  let query = `
    SELECT COUNT(*) as count
    FROM profiles
    WHERE LOWER(username) = $1
  `;
  const params: unknown[] = [lowerUsername];

  if (excludeUserId) {
    query += ` AND user_id != $2`;
    params.push(excludeUserId);
  }

  const result = await execute<{ count: string }>(query, params);
  const count = parseInt(result[0]?.count || '0', 10);
  return count === 0;
}

