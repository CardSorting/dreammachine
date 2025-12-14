/**
 * Profile Module Utilities
 *
 * Shared utility functions for profile operations including
 * authorization checks, validation, and data transformation.
 */

import { createClient } from '../../../../server';
import { getServerUser, requireServerUserId } from '../../../../auth/server';
import { DatabaseError, PermissionError } from '../../../../errors';
import type { ProfileRow } from '../types';

// =============================================================================
// Authorization Helpers
// =============================================================================

/**
 * Ensures user is authenticated
 * @throws {DatabaseError} If user is not authenticated
 */
export async function requireAuthentication(): Promise<string> {
  return await requireServerUserId();
}

/**
 * Checks if user can access a specific resource
 * @param userId - User ID to check access for
 * @param currentUserId - Current authenticated user ID
 * @throws {PermissionError} If access is denied
 */
export function requireResourceAccess(
  userId: string,
  currentUserId: string
): void {
  if (userId !== currentUserId) {
    throw new PermissionError(
      'Access denied: You can only access your own profile',
      'profile',
      'read'
    );
  }
}

/**
 * Checks if user can access email-based resource
 * @param email - Email to check access for
 * @param currentUserEmail - Current authenticated user email
 * @throws {PermissionError} If access is denied
 */
export function requireEmailAccess(
  email: string,
  currentUserEmail: string | undefined
): void {
  if (!currentUserEmail) {
    throw new DatabaseError('User not authenticated');
  }

  if (email !== currentUserEmail) {
    throw new PermissionError(
      'Access denied: You can only access your own email',
      'profile',
      'read'
    );
  }
}

// =============================================================================
// Validation Helpers
// =============================================================================

/**
 * Validates username format
 * @param username - Username to validate
 * @returns True if valid, false otherwise
 */
export function isValidUsername(username: string): boolean {
  // Username should be alphanumeric with underscores, 3-30 characters
  const usernameRegex = /^[a-zA-Z0-9_]{3,30}$/;
  return usernameRegex.test(username);
}

/**
 * Normalizes username for comparison (lowercase)
 * @param username - Username to normalize
 * @returns Normalized username
 */
export function normalizeUsername(username: string): string {
  return username.toLowerCase().trim();
}

// =============================================================================
// Data Transformation Helpers
// =============================================================================

/**
 * Sanitizes profile data for public display
 * @param profile - Profile to sanitize
 * @returns Sanitized profile
 */
export function sanitizeProfile(profile: ProfileRow | null): ProfileRow | null {
  if (!profile) {
    return null;
  }

  // Remove sensitive fields if needed
  // For now, we trust RLS policies, but this can be extended
  return profile;
}
