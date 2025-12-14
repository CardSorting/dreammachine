/**
 * Profile Service
 *
 * Business logic layer for profile operations.
 * Composes repository functions with business rules, authorization, and validation.
 * Follows Single Responsibility Principle - handles business logic only.
 */

import { NotFoundError } from '../../../../errors';
import {
  getProfileById as getProfileByIdFromRepo,
  getProfileByEmail as getProfileByEmailFromRepo,
  updateProfile as updateProfileFromRepo,
  isUsernameAvailable as isUsernameAvailableFromRepo,
} from '../repositories';
import {
  requireAuthentication,
  requireResourceAccess,
  requireEmailAccess,
  normalizeUsername,
} from '../utils';
import { getServerUser } from '../../../../auth/server';
import { createObservabilityContext, generateOperationId, withObservability } from '../core';
import { PROFILE_OPERATIONS } from '../constants';
import type { ProfileRow, ProfileUpdate } from '../types';

// =============================================================================
// Service Functions
// =============================================================================

/**
 * Gets the current user's profile
 *
 * @returns User profile, or null if not found
 * @throws {DatabaseError} If query fails
 */
export async function getCurrentProfile(): Promise<ProfileRow | null> {
  const userId = await requireAuthentication();
  
  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId
  );

  return withObservability(context, PROFILE_OPERATIONS.GET_CURRENT_PROFILE, async () => {
    return await getProfileByIdFromRepo(userId);
  });
}

/**
 * Gets a profile by user ID (with authorization check)
 *
 * @param userId - User ID
 * @returns Profile, or null if not found
 * @throws {DatabaseError} If query fails
 * @throws {PermissionError} If access is denied
 */
export async function getProfileById(userId: string): Promise<ProfileRow | null> {
  const currentUserId = await requireAuthentication();
  
  // Authorization: Users can only view their own profile
  requireResourceAccess(userId, currentUserId);

  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId
  );

  return withObservability(context, PROFILE_OPERATIONS.GET_PROFILE_BY_ID, async () => {
    return await getProfileByIdFromRepo(userId);
  });
}

/**
 * Gets a profile by email (with authorization check)
 * Note: Users can only search their own email
 *
 * @param email - Email address
 * @returns Profile, or null if not found
 * @throws {DatabaseError} If query fails
 * @throws {PermissionError} If access is denied
 */
export async function getProfileByEmail(email: string): Promise<ProfileRow | null> {
  const { user } = await getServerUser();
  
  if (!user) {
    throw new Error('User not authenticated');
  }

  // Authorization: Users can only search their own email
  requireEmailAccess(email, user.email);

  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    user.id
  );

  return withObservability(context, PROFILE_OPERATIONS.GET_PROFILE_BY_EMAIL, async () => {
    return await getProfileByEmailFromRepo(email);
  });
}

/**
 * Updates the current user's profile
 *
 * @param updates - Profile updates
 * @returns Updated profile
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If profile not found
 */
export async function updateProfile(updates: ProfileUpdate): Promise<ProfileRow> {
  const userId = await requireAuthentication();

  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    userId
  );

  return withObservability(context, PROFILE_OPERATIONS.UPDATE_PROFILE, async () => {
    const updatedProfile = await updateProfileFromRepo(userId, updates);

    if (!updatedProfile) {
      throw new NotFoundError('Profile not found', 'profile', userId);
    }

    return updatedProfile;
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
  // Normalize username for consistent checking
  const normalizedUsername = normalizeUsername(username);

  const context = createObservabilityContext(
    generateOperationId(),
    undefined,
    undefined,
    excludeUserId
  );

  return withObservability(context, PROFILE_OPERATIONS.CHECK_USERNAME_AVAILABILITY, async () => {
    // excludeUserId is optional - if not provided, the repository will check against all users
    return await isUsernameAvailableFromRepo(normalizedUsername, excludeUserId);
  });
}
