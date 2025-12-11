// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Supabase auth server can only be used on the server');
}

import { createClient } from '../server';
import { PermissionError, handleAuthError, SupabaseError } from '../errors';
import type { UserResult, SessionResult } from './types';
import type { User, Session } from '@supabase/supabase-js';

/**
 * Runtime guard to ensure server-only code
 */
function ensureServerOnly(functionName: string) {
  if (typeof window !== 'undefined') {
    throw new SupabaseError(
      `${functionName} cannot be used in client-side code. ` +
      'Use @/lib/supabase/auth/client instead.'
    );
  }
}

/**
 * Get the current authenticated user from server context
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/auth/client for client-side code.
 * 
 * This function retrieves the user without throwing an error if
 * no user is authenticated. Use this when authentication is optional.
 * 
 * @returns User result with user and error properties
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Component or Server Action
 * const { user, error } = await getServerUser();
 * if (user) {
 *   // User is authenticated
 * }
 * ```
 */
export async function getServerUser(): Promise<UserResult> {
  ensureServerOnly('getServerUser');
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error) {
      return {
        user: null,
        error: handleAuthError(error) as any,
      };
    }

    return {
      user: user ?? null,
      error: null,
    };
  } catch (error) {
    return {
      user: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Require an authenticated user from server context
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/auth/client for client-side code.
 * 
 * This function throws an error if no user is authenticated.
 * Use this in Server Actions and Route Handlers where authentication
 * is required.
 * 
 * @returns User object (guaranteed to be non-null)
 * @throws {PermissionError} If user is not authenticated
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Action
 * const user = await requireServerUser();
 * // User is guaranteed to be authenticated here
 * ```
 */
export async function requireServerUser(): Promise<User> {
  ensureServerOnly('requireServerUser');
  const { user, error } = await getServerUser();

  if (error || !user) {
    throw new PermissionError(
      'Authentication required',
      'user',
      'read'
    );
  }

  return user;
}

/**
 * Get the current session from server context
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/auth/client for client-side code.
 * 
 * This function retrieves the full session object without throwing
 * an error if no session exists. Use this when you need session
 * metadata (like access tokens) or when authentication is optional.
 * 
 * @returns Session result with session and error properties
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Component or Server Action
 * const { session, error } = await getServerSession();
 * if (session) {
 *   const accessToken = session.access_token;
 * }
 * ```
 */
export async function getServerSession(): Promise<SessionResult> {
  ensureServerOnly('getServerSession');
  try {
    const supabase = await createClient();
    const { data: { session }, error } = await supabase.auth.getSession();

    if (error) {
      return {
        session: null,
        error: handleAuthError(error) as any,
      };
    }

    return {
      session: session ?? null,
      error: null,
    };
  } catch (error) {
    return {
      session: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Require a valid session from server context
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/auth/client for client-side code.
 * 
 * This function throws an error if no session exists.
 * Use this when you need session metadata and authentication
 * is required.
 * 
 * @returns Session object (guaranteed to be non-null)
 * @throws {PermissionError} If session is not available
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Action
 * const session = await requireServerSession();
 * const accessToken = session.access_token;
 * ```
 */
export async function requireServerSession(): Promise<Session> {
  ensureServerOnly('requireServerSession');
  const { session, error } = await getServerSession();

  if (error || !session) {
    throw new PermissionError(
      'Authentication required',
      'session',
      'read'
    );
  }

  return session;
}

/**
 * Get user ID from server context
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/auth/client for client-side code.
 * 
 * Convenience function that returns just the user ID.
 * Returns null if user is not authenticated.
 * 
 * @returns User ID string or null
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Component or Server Action
 * const userId = await getServerUserId();
 * if (userId) {
 *   // User is authenticated
 * }
 * ```
 */
export async function getServerUserId(): Promise<string | null> {
  ensureServerOnly('getServerUserId');
  const { user } = await getServerUser();
  return user?.id ?? null;
}

/**
 * Require user ID from server context
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/auth/client for client-side code.
 * 
 * Convenience function that returns the user ID and throws
 * if user is not authenticated.
 * 
 * @returns User ID string
 * @throws {PermissionError} If user is not authenticated
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Action
 * const userId = await requireServerUserId();
 * // userId is guaranteed to be a string
 * ```
 */
export async function requireServerUserId(): Promise<string> {
  ensureServerOnly('requireServerUserId');
  const user = await requireServerUser();
  return user.id;
}

