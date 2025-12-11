/**
 * Client-side authentication service
 * 
 * This service provides all client-side authentication operations
 * using the browser Supabase client. All operations use shared core
 * implementations to eliminate code duplication.
 * 
 * Best practices:
 * - Uses shared core operations (DRY principle)
 * - Consistent error handling
 * - Type-safe operations
 */

'use client';

import { createClient } from '../../client';
import type { AuthResult, OAuthProvider, UserResult, SessionResult } from '../types';
import type { User, AuthError } from '@supabase/supabase-js';
import {
  signUpOperation,
  signInOperation,
  signOutOperation,
  signInWithOAuthOperation,
  resetPasswordOperation,
  updatePasswordOperation,
  normalizeAuthError,
} from '../core/authOperations';
import { getErrorMessage } from '../../errors';

/**
 * Sign up a new user with email and password
 */
export async function signUp(
  email: string,
  password: string,
  fullName?: string
): Promise<AuthResult<{ user: User | null; session: import('@supabase/supabase-js').Session | null }>> {
  const supabase = createClient();
  return signUpOperation(supabase, email, password, fullName);
}

/**
 * Sign in a user with email and password
 */
export async function signIn(
  email: string,
  password: string
): Promise<AuthResult<{ user: User; session: import('@supabase/supabase-js').Session }>> {
  const supabase = createClient();
  return signInOperation(supabase, email, password);
}

/**
 * Sign out the current user
 */
export async function signOut(): Promise<AuthResult<void>> {
  const supabase = createClient();
  return signOutOperation(supabase);
}

/**
 * Sign in with OAuth provider
 */
export async function signInWithOAuth(
  provider: OAuthProvider,
  redirectTo?: string
): Promise<AuthResult<{ url: string }>> {
  const supabase = createClient();
  const callbackUrl = redirectTo || `${window.location.origin}/auth/callback`;
  return signInWithOAuthOperation(supabase, provider, callbackUrl);
}

/**
 * Request password reset email
 */
export async function resetPassword(
  email: string,
  redirectTo?: string
): Promise<AuthResult<void>> {
  const supabase = createClient();
  const resetUrl = redirectTo || `${window.location.origin}/auth/reset-password`;
  return resetPasswordOperation(supabase, email, resetUrl);
}

/**
 * Get the current authenticated user
 * Uses native Supabase getUser() which auto-refreshes sessions
 */
export async function getCurrentUser(): Promise<UserResult> {
  try {
    const supabase = createClient();
    // getUser() automatically refreshes expired sessions (native Supabase)
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) {
      return {
        user: null,
        error: normalizeAuthError(error),
      };
    }

    return {
      user: user ?? null,
      error: null,
    };
  } catch (error) {
    return {
      user: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Get the current session
 * 
 * Note: Prefer getCurrentUser() for most use cases, as it uses
 * the modern API and handles session refresh automatically.
 */
export async function getCurrentSession(): Promise<SessionResult> {
  try {
    const supabase = createClient();
    const { data: { session }, error } = await supabase.auth.getSession();

    if (error) {
      return {
        session: null,
        error: normalizeAuthError(error),
      };
    }

    return {
      session: session ?? null,
      error: null,
    };
  } catch (error) {
    return {
      session: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Update user password
 */
export async function updatePassword(
  newPassword: string
): Promise<AuthResult<void>> {
  const supabase = createClient();
  return updatePasswordOperation(supabase, newPassword);
}

/**
 * Get user-friendly error message from auth error
 * 
 * Re-exports the centralized error message utility for consistency.
 * Use this instead of duplicating error message logic.
 */
export function getAuthErrorMessage(error: unknown): string {
  return getErrorMessage(error);
}

