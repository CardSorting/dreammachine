/**
 * Client-side authentication service
 * 
 * This service provides all client-side authentication operations
 * using the browser Supabase client. All operations use shared core
 * implementations to eliminate code duplication.
 * 
 * ⚠️ CLIENT-ONLY: This module must only be used in client components.
 * Use server-side services for server components, route handlers, and server actions.
 * 
 * Best practices:
 * - Uses shared core operations (DRY principle)
 * - Consistent error handling
 * - Type-safe operations
 * - Runtime guards to prevent server-side usage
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
import { getClientSiteUrl } from '../../env';

/**
 * Runtime guard helper: Ensure function is only called on the client
 * This is called inside each function, not at module level, to avoid
 * throwing during SSR module evaluation (which is expected for 'use client' modules)
 */
function assertClientSide(functionName: string): void {
  if (typeof window === 'undefined' && process.env.NODE_ENV !== 'test') {
    throw new Error(
      `Client auth service function ${functionName} cannot be used on the server. Use @/lib/supabase/server/services/authService instead.`
    );
  }
}

/**
 * Sign up a new user with email and password
 * 
 * @param email - User email address
 * @param password - User password
 * @param fullName - Optional full name
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function signUp(
  email: string,
  password: string,
  fullName?: string,
  client?: ReturnType<typeof createClient>
): Promise<AuthResult<{ user: User | null; session: import('@supabase/supabase-js').Session | null }>> {
  assertClientSide('signUp');
  try {
    const supabase = client ?? createClient();
    return await signUpOperation(supabase, email, password, fullName);
  } catch (error) {
    // Handle client creation failures or other unexpected errors
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign in a user with email and password
 * 
 * @param email - User email address
 * @param password - User password
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function signIn(
  email: string,
  password: string,
  client?: ReturnType<typeof createClient>
): Promise<AuthResult<{ user: User; session: import('@supabase/supabase-js').Session }>> {
  assertClientSide('signIn');
  try {
    const supabase = client ?? createClient();
    return await signInOperation(supabase, email, password);
  } catch (error) {
    // Handle client creation failures or other unexpected errors
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign out the current user
 * 
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function signOut(
  client?: ReturnType<typeof createClient>
): Promise<AuthResult<void>> {
  assertClientSide('signOut');
  try {
    const supabase = client ?? createClient();
    return await signOutOperation(supabase);
  } catch (error) {
    // Handle client creation failures or other unexpected errors
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign in with OAuth provider
 * 
 * @param provider - OAuth provider
 * @param redirectTo - Optional redirect URL
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function signInWithOAuth(
  provider: OAuthProvider,
  redirectTo?: string,
  client?: ReturnType<typeof createClient>
): Promise<AuthResult<{ url: string }>> {
  assertClientSide('signInWithOAuth');
  try {
    const supabase = client ?? createClient();
    // Use getClientSiteUrl() to handle 0.0.0.0 case properly
    const callbackUrl = redirectTo || `${getClientSiteUrl()}/auth/callback`;
    return await signInWithOAuthOperation(supabase, provider, callbackUrl);
  } catch (error) {
    // Handle client creation failures or other unexpected errors
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Request password reset email
 * 
 * @param email - User email address
 * @param redirectTo - Optional redirect URL
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function resetPassword(
  email: string,
  redirectTo?: string,
  client?: ReturnType<typeof createClient>
): Promise<AuthResult<void>> {
  assertClientSide('resetPassword');
  try {
    const supabase = client ?? createClient();
    // Use getClientSiteUrl() to handle 0.0.0.0 case properly
    const resetUrl = redirectTo || `${getClientSiteUrl()}/auth/reset-password`;
    return await resetPasswordOperation(supabase, email, resetUrl);
  } catch (error) {
    // Handle client creation failures or other unexpected errors
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Get the current authenticated user
 * Uses native Supabase getUser() which auto-refreshes sessions
 * 
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function getCurrentUser(
  client?: ReturnType<typeof createClient>
): Promise<UserResult> {
  assertClientSide('getCurrentUser');
  try {
    const supabase = client ?? createClient();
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
 * 
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function getCurrentSession(
  client?: ReturnType<typeof createClient>
): Promise<SessionResult> {
  assertClientSide('getCurrentSession');
  try {
    const supabase = client ?? createClient();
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
 * 
 * @param newPassword - New password
 * @param client - Optional Supabase client instance (for dependency injection/testing)
 */
export async function updatePassword(
  newPassword: string,
  client?: ReturnType<typeof createClient>
): Promise<AuthResult<void>> {
  assertClientSide('updatePassword');
  try {
    const supabase = client ?? createClient();
    return await updatePasswordOperation(supabase, newPassword);
  } catch (error) {
    // Handle client creation failures or other unexpected errors
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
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

