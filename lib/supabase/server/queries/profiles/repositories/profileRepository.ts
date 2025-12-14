/**
 * Profile Repository
 *
 * Data access layer for profile operations.
 * Handles all database queries related to profiles.
 * Follows Single Responsibility Principle - only handles data access.
 */

import { createClient } from '../../../../server';
import { handleDatabaseError } from '../../../../errors';
import { 
  buildProfileQuery, 
  executeSingleQuery, 
  executeQuery 
} from '../core/queryBuilder';
import { 
  createObservabilityContext, 
  generateOperationId,
  withObservability 
} from '../core';
import { NOT_FOUND_ERROR_CODE, PROFILE_OPERATIONS } from '../constants';
import { PROFILE_SELECT, PROFILE_MINIMAL_SELECT, type ProfileRow, type ProfileUpdate } from '../types';

// =============================================================================
// Repository Functions
// =============================================================================

/**
 * Gets a profile by user ID
 *
 * @param userId - User ID
 * @returns Profile, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getProfileById(userId: string): Promise<ProfileRow | null> {
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId
  );

  return withObservability(context, PROFILE_OPERATIONS.GET_PROFILE_BY_ID, async () => {
    const supabase = await createClient();

    const query = buildProfileQuery(
      supabase.from('profiles'),
      {
        select: PROFILE_SELECT,
        filters: [
          { column: 'id', operator: 'eq', value: userId }
        ]
      }
    );

    try {
      return await executeSingleQuery<ProfileRow>(query, NOT_FOUND_ERROR_CODE);
    } catch (error) {
      throw handleDatabaseError(error as any);
    }
  });
}

/**
 * Gets a profile by email
 *
 * @param email - Email address
 * @returns Profile, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getProfileByEmail(email: string): Promise<ProfileRow | null> {
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    undefined,
    email
  );

  return withObservability(context, PROFILE_OPERATIONS.GET_PROFILE_BY_EMAIL, async () => {
    const supabase = await createClient();

    const query = buildProfileQuery(
      supabase.from('profiles'),
      {
        select: PROFILE_SELECT,
        filters: [
          { column: 'email', operator: 'eq', value: email }
        ]
      }
    );

    try {
      return await executeSingleQuery<ProfileRow>(query, NOT_FOUND_ERROR_CODE);
    } catch (error) {
      throw handleDatabaseError(error as any);
    }
  });
}

/**
 * Updates a profile by user ID
 *
 * @param userId - User ID
 * @param updates - Profile updates
 * @returns Updated profile
 * @throws {DatabaseError} If update fails
 */
export async function updateProfile(
  userId: string,
  updates: ProfileUpdate
): Promise<ProfileRow> {
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId
  );

  return withObservability(context, PROFILE_OPERATIONS.UPDATE_PROFILE, async () => {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select(PROFILE_SELECT)
      .single();

    if (error) {
      throw handleDatabaseError(error);
    }

    if (!data) {
      throw new Error('Profile not found after update');
    }

    return data;
  });
}

/**
 * Checks if a username is available (case-insensitive)
 *
 * @param username - Username to check
 * @param excludeUserId - User ID to exclude from check (for updates)
 * @returns True if username is available, false if taken
 * @throws {DatabaseError} If query fails
 */
export async function isUsernameAvailable(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    excludeUserId
  );

  return withObservability(context, PROFILE_OPERATIONS.CHECK_USERNAME_AVAILABILITY, async () => {
    const supabase = await createClient();

    // Case-insensitive check using ilike
    const query = buildProfileQuery(
      supabase.from('profiles'),
      {
        select: PROFILE_MINIMAL_SELECT,
        filters: [
          { column: 'username', operator: 'ilike', value: username }
        ]
      }
    ).limit(1);

    try {
      const data = await executeQuery<{ id: string; username: string }>(query);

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
    } catch (error) {
      throw handleDatabaseError(error as any);
    }
  });
}
