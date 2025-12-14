/**
 * Pure Session Validation Utilities
 * 
 * These are pure utility functions that operate on Session objects.
 * They don't require server-only code and can be used in:
 * - Edge Middleware
 * - Client Components
 * - Server Components
 * 
 * These functions are extracted from sessionService to avoid server-only restrictions.
 */

import type { Session, User } from '@supabase/supabase-js';

export interface SessionMetadata {
  isValid: boolean;
  isExpired: boolean;
  expiresAt: Date | null;
  timeUntilExpiry: number | null;
  shouldRefresh: boolean;
}

/**
 * Check if session is valid and not expired
 * 
 * @param session - Session to check
 * @returns True if session is valid
 */
export function isSessionValid(session: Session | null): boolean {
  if (!session) {
    return false;
  }

  if (session.expires_at) {
    const now = Math.floor(Date.now() / 1000);
    return session.expires_at > now;
  }

  // If no expires_at, assume session is valid if it exists
  return true;
}

/**
 * Get session metadata for observability and debugging
 * 
 * @param session - Session to analyze
 * @returns Session metadata
 */
export function getSessionMetadata(session: Session | null): SessionMetadata {
  if (!session) {
    return {
      isValid: false,
      isExpired: true,
      expiresAt: null,
      timeUntilExpiry: null,
      shouldRefresh: false,
    };
  }

  const expiresAt = session.expires_at
    ? new Date(session.expires_at * 1000)
    : null;

  const now = Math.floor(Date.now() / 1000);
  const isExpired = session.expires_at ? session.expires_at <= now : false;
  const isValid = !isExpired;
  const timeUntilExpiry = session.expires_at
    ? Math.max(0, session.expires_at - now)
    : null;

  // Refresh if less than 5 minutes remaining
  const shouldRefresh = timeUntilExpiry !== null && timeUntilExpiry < 300;

  return {
    isValid,
    isExpired,
    expiresAt,
    timeUntilExpiry,
    shouldRefresh,
  };
}

/**
 * Check if user has a valid session
 * 
 * @param user - User to check
 * @param session - Session to check
 * @returns True if user has valid session
 */
export function hasValidSession(user: User | null, session: Session | null): boolean {
  return user !== null && isSessionValid(session);
}
