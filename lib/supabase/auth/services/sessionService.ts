/**
 * Centralized Session Management Service
 * 
 * This service provides atomic, observable session operations using Supabase native methods.
 * All session operations are centralized here to follow DRY principles and ensure consistency.
 * 
 * Features:
 * - Atomic session operations (get, verify, refresh)
 * - Comprehensive observability (logging, metrics, error tracking)
 * - Native Supabase session management
 * - Type-safe operations
 * - Consistent error handling
 * 
 * ⚠️ SERVER-ONLY: This module must only be used in server-side code.
 */

import 'server-only';

import type { TypedSupabaseClient } from '../../shared/types';
import type { User, Session, AuthError } from '@supabase/supabase-js';
import { createSessionObservability } from '../observability/sessionObservability';

export interface SessionResult {
  user: User | null;
  session: Session | null;
  error: AuthError | null;
}

export interface VerifiedSession {
  user: User;
  session: Session;
  userId: string;
  email?: string;
}

export interface SessionMetadata {
  isValid: boolean;
  isExpired: boolean;
  expiresAt: Date | null;
  timeUntilExpiry: number | null;
  shouldRefresh: boolean;
}

/**
 * Centralized session service with observability
 */
class SessionService {
  private observability = createSessionObservability();

  /**
   * Get current user and session atomically
   * Uses native Supabase getUser() which automatically refreshes expired sessions
   * 
   * @param client - Supabase client instance
   * @returns Session result with user, session, and error
   */
  async getSession(client: TypedSupabaseClient): Promise<SessionResult> {
    const operationId = this.observability.startOperation('getSession');
    
    try {
      // Use native Supabase getUser() which auto-refreshes expired sessions
      // This is atomic - either we get a valid session or we don't
      const [userResult, sessionResult] = await Promise.all([
        client.auth.getUser(),
        client.auth.getSession(),
      ]);

      const { data: { user }, error: getUserError } = userResult;
      const { data: { session }, error: sessionError } = sessionResult;

      // Determine the primary error (prefer getUser error as it's more reliable)
      const error = getUserError || sessionError || null;

      const result: SessionResult = {
        user: user ?? null,
        session: session ?? null,
        error,
      };

      // Log operation result
      if (error) {
        this.observability.logError(operationId, 'getSession', error, {
          hasUser: !!user,
          hasSession: !!session,
        });
      } else if (user && session) {
        this.observability.logSuccess(operationId, 'getSession', {
          userId: user.id,
          sessionExpiresAt: session.expires_at,
        });
      } else {
        this.observability.logInfo(operationId, 'getSession', {
          message: 'No active session',
          hasUser: !!user,
          hasSession: !!session,
        });
      }

      return result;
    } catch (error) {
      this.observability.logError(operationId, 'getSession', error as Error);
      return {
        user: null,
        session: null,
        error: error as AuthError,
      };
    } finally {
      this.observability.endOperation(operationId);
    }
  }

  /**
   * Verify session exists and is valid
   * Throws error if session is invalid or missing
   * 
   * @param client - Supabase client instance
   * @param expectedUserId - Optional expected user ID for verification
   * @returns Verified session with user and session
   * @throws {Error} If session is invalid or missing
   */
  async verifySession(
    client: TypedSupabaseClient,
    expectedUserId?: string
  ): Promise<VerifiedSession> {
    const operationId = this.observability.startOperation('verifySession');
    
    try {
      const sessionResult = await this.getSession(client);

      if (sessionResult.error) {
        const error = new Error(
          `Session verification failed: ${sessionResult.error.message}`
        );
        this.observability.logError(operationId, 'verifySession', error, {
          authError: sessionResult.error.message,
        });
        throw error;
      }

      if (!sessionResult.user || !sessionResult.session) {
        const error = new Error(
          'No authenticated session found. Please ensure you are logged in.'
        );
        this.observability.logError(operationId, 'verifySession', error, {
          hasUser: !!sessionResult.user,
          hasSession: !!sessionResult.session,
        });
        throw error;
      }

      // Verify user ID matches if provided
      if (expectedUserId && sessionResult.user.id !== expectedUserId) {
        const error = new Error(
          `User ID mismatch: authenticated user (${sessionResult.user.id}) does not match expected user ID (${expectedUserId})`
        );
        this.observability.logError(operationId, 'verifySession', error, {
          authenticatedUserId: sessionResult.user.id,
          expectedUserId,
        });
        throw error;
      }

      // Verify session is not expired
      const session = sessionResult.session;
      if (session.expires_at) {
        const now = Math.floor(Date.now() / 1000);
        if (session.expires_at <= now) {
          const error = new Error('Session has expired');
          this.observability.logError(operationId, 'verifySession', error, {
            expiresAt: session.expires_at,
            now,
          });
          throw error;
        }
      }

      const verified: VerifiedSession = {
        user: sessionResult.user,
        session,
        userId: sessionResult.user.id,
        email: sessionResult.user.email,
      };

      this.observability.logSuccess(operationId, 'verifySession', {
        userId: verified.userId,
        sessionExpiresAt: session.expires_at,
      });

      return verified;
    } catch (error) {
      this.observability.logError(operationId, 'verifySession', error as Error);
      throw error;
    } finally {
      this.observability.endOperation(operationId);
    }
  }

  /**
   * Get session metadata for observability and debugging
   * 
   * @param session - Session to analyze
   * @returns Session metadata
   */
  getSessionMetadata(session: Session | null): SessionMetadata {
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
   * Check if session is valid and not expired
   * 
   * @param session - Session to check
   * @returns True if session is valid
   */
  isSessionValid(session: Session | null): boolean {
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
   * Check if user has a valid session
   * 
   * @param user - User to check
   * @param session - Session to check
   * @returns True if user has valid session
   */
  hasValidSession(user: User | null, session: Session | null): boolean {
    return user !== null && this.isSessionValid(session);
  }
}

// Export singleton instance
export const sessionService = new SessionService();

// Export convenience functions for backward compatibility
export async function getSession(
  client: TypedSupabaseClient
): Promise<SessionResult> {
  return sessionService.getSession(client);
}

export async function verifySession(
  client: TypedSupabaseClient,
  expectedUserId?: string
): Promise<VerifiedSession> {
  return sessionService.verifySession(client, expectedUserId);
}

export function getSessionMetadata(
  session: Session | null
): SessionMetadata {
  return sessionService.getSessionMetadata(session);
}

export function isSessionValid(session: Session | null): boolean {
  return sessionService.isSessionValid(session);
}

export function hasValidSession(
  user: User | null,
  session: Session | null
): boolean {
  return sessionService.hasValidSession(user, session);
}
