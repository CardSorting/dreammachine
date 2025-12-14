/**
 * Session Management Utilities
 * 
 * Consolidated session utilities that delegate to the centralized session service.
 * This ensures DRY principles and consistent behavior across the application.
 * 
 * ⚠️ NOTE: These utilities are now thin wrappers around the centralized session service.
 * For server-side code, prefer using the session service directly for better observability.
 */

import type { Session, User } from '@supabase/supabase-js';
import {
  isSessionValid as isSessionValidUtil,
  hasValidSession as hasValidSessionUtil,
  getSessionMetadata as getSessionMetadataUtil,
  type SessionMetadata,
} from './sessionValidation';

/**
 * Check if a session is valid and not expired
 * Delegates to pure utility function from sessionValidation
 * 
 * @param session - Session to check
 * @returns True if session is valid
 * 
 * @example
 * ```ts
 * if (isSessionValid(session)) {
 *   // Session is valid
 * }
 * ```
 */
export function isSessionValid(session: Session | null): boolean {
  return isSessionValidUtil(session);
}

/**
 * Check if a session is expired
 * 
 * @param session - Session to check
 * @returns True if session is expired
 * 
 * @example
 * ```ts
 * if (isSessionExpired(session)) {
 *   // Refresh session
 * }
 * ```
 */
export function isSessionExpired(session: Session | null): boolean {
  if (!session) {
    return true;
  }

  const expiresAt = session.expires_at;
  if (!expiresAt) {
    return false; // No expiration time, assume valid
  }

  const now = Math.floor(Date.now() / 1000);
  return expiresAt <= now;
}

/**
 * Get time until session expires in seconds
 * 
 * @param session - Session to check
 * @returns Seconds until expiration, or null if no expiration
 * 
 * @example
 * ```ts
 * const timeUntilExpiry = getTimeUntilExpiry(session);
 * if (timeUntilExpiry && timeUntilExpiry < 300) {
 *   // Refresh session soon
 * }
 * ```
 */
export function getTimeUntilExpiry(session: Session | null): number | null {
  if (!session || !session.expires_at) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  const timeUntilExpiry = session.expires_at - now;

  return timeUntilExpiry > 0 ? timeUntilExpiry : 0;
}

/**
 * Check if session should be refreshed soon
 * 
 * @param session - Session to check
 * @param thresholdSeconds - Threshold in seconds before expiry (default: 300 = 5 minutes)
 * @returns True if session should be refreshed
 * 
 * @example
 * ```ts
 * if (shouldRefreshSession(session)) {
 *   // Refresh session proactively
 * }
 * ```
 */
export function shouldRefreshSession(
  session: Session | null,
  thresholdSeconds: number = 300
): boolean {
  if (!session) {
    return false;
  }

  const timeUntilExpiry = getTimeUntilExpiry(session);
  if (timeUntilExpiry === null) {
    return false; // No expiration time
  }

  return timeUntilExpiry < thresholdSeconds;
}

/**
 * Check if user has a valid session
 * Delegates to pure utility function from sessionValidation
 * 
 * @param user - User to check
 * @param session - Session to check
 * @returns True if user has valid session
 * 
 * @example
 * ```ts
 * if (hasValidSession(user, session)) {
 *   // User is authenticated
 * }
 * ```
 */
export function hasValidSession(
  user: User | null,
  session: Session | null
): boolean {
  return hasValidSessionUtil(user, session);
}

/**
 * Get session metadata for logging/debugging
 * Delegates to pure utility function from sessionValidation
 * 
 * @param session - Session to analyze
 * @returns Session metadata object
 * 
 * @example
 * ```ts
 * const metadata = getSessionMetadata(session);
 * console.log('Session expires at:', metadata.expiresAt);
 * ```
 */
export function getSessionMetadata(session: Session | null): SessionMetadata {
  return getSessionMetadataUtil(session);
}

