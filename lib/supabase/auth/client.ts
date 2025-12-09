'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '../types';
import { supabaseConfig } from '../config';
import { AuthenticationError, handleAuthError } from '../errors';
import type { UserResult, SessionResult } from './types';
import type { User, Session } from '@supabase/supabase-js';

/**
 * Singleton instance of the Supabase browser client
 * Created once per module load and reused across the application
 */
let clientInstance: ReturnType<typeof createBrowserClient<Database>> | null = null;

/**
 * Create or get the singleton Supabase browser client
 * 
 * This function returns a singleton client instance that is
 * reused across the application for optimal performance.
 * 
 * @returns Supabase client instance
 * @throws {AuthenticationError} If configuration is invalid
 * 
 * @example
 * ```ts
 * const supabase = getBrowserClient();
 * const { data: { user } } = await supabase.auth.getUser();
 * ```
 */
export function getBrowserClient() {
  // Return existing instance if available
  if (clientInstance) {
    return clientInstance;
  }

  // Validate configuration
  try {
    clientInstance = createBrowserClient<Database>(
      supabaseConfig.url,
      supabaseConfig.anonKey
    );
    return clientInstance;
  } catch (error) {
    const authError = error && typeof error === 'object' && 'status' in error 
      ? error as import('@supabase/supabase-js').AuthError 
      : undefined;
    throw new AuthenticationError(
      'Failed to create Supabase browser client',
      undefined,
      authError
    );
  }
}

/**
 * Get the current authenticated user from browser context
 * 
 * This function uses the modern `getUser()` API which automatically
 * refreshes the session if needed. Use this instead of `getSession()`.
 * 
 * @returns User result with user and error properties
 * 
 * @example
 * ```ts
 * const { user, error } = await getClientUser();
 * if (user) {
 *   // User is authenticated
 * }
 * ```
 */
export async function getClientUser(): Promise<UserResult> {
  try {
    const supabase = getBrowserClient();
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
 * Get the current session from browser context
 * 
 * Note: Prefer `getClientUser()` for most use cases, as it uses
 * the modern API and handles session refresh automatically.
 * 
 * @returns Session result with session and error properties
 * 
 * @example
 * ```ts
 * const { session, error } = await getClientSession();
 * if (session) {
 *   const accessToken = session.access_token;
 * }
 * ```
 */
export async function getClientSession(): Promise<SessionResult> {
  try {
    const supabase = getBrowserClient();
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
 * Ensure auth state is properly initialized
 * 
 * This helper function can be used to initialize auth state
 * in client components. It subscribes to auth state changes
 * and returns a cleanup function.
 * 
 * @param callback - Function called when auth state changes
 * @returns Cleanup function to unsubscribe
 * 
 * @example
 * ```ts
 * useEffect(() => {
 *   return ensureAuthState((event, session) => {
 *     console.log('Auth state changed:', event, session);
 *   });
 * }, []);
 * ```
 */
export function ensureAuthState(
  callback: (event: string, session: Session | null) => void
) {
  const supabase = getBrowserClient();
  
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });

  return () => {
    subscription.unsubscribe();
  };
}

/**
 * Reset the client instance (useful for testing or re-authentication)
 * @internal
 */
export function resetBrowserClient() {
  clientInstance = null;
}

