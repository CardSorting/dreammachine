/**
 * Client-side authentication service
 * 
 * This service provides all client-side authentication operations
 * using the browser Supabase client. All operations are designed
 * to work in React components and client-side code.
 */

'use client';

import { getBrowserClient } from '../client';
import { handleAuthError, getErrorMessage } from '../../errors';
import type { AuthResult, OAuthProvider, UserResult, SessionResult } from '../types';
import type { User, Session, AuthError } from '@supabase/supabase-js';

/**
 * Sign up a new user with email and password
 * 
 * @param email - User email address
 * @param password - User password
 * @param fullName - Optional full name
 * @returns Auth result with user data or error
 * 
 * @example
 * ```ts
 * const { data, error } = await signUp('user@example.com', 'password123', 'John Doe');
 * ```
 */
export async function signUp(
  email: string,
  password: string,
  fullName?: string
): Promise<AuthResult<{ user: User | null; session: Session | null }>> {
  try {
    const supabase = getBrowserClient();
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    });

    if (error) {
      return {
        data: null,
        error: handleAuthError(error) as any,
      };
    }

    return {
      data: {
        user: data.user,
        session: data.session,
      },
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Sign in a user with email and password
 * 
 * @param email - User email address
 * @param password - User password
 * @returns Auth result with user data or error
 * 
 * @example
 * ```ts
 * const { data, error } = await signIn('user@example.com', 'password123');
 * ```
 */
export async function signIn(
  email: string,
  password: string
): Promise<AuthResult<{ user: User; session: Session }>> {
  try {
    const supabase = getBrowserClient();
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return {
        data: null,
        error: handleAuthError(error) as any,
      };
    }

    if (!data.user || !data.session) {
      return {
        data: null,
        error: handleAuthError({
          message: 'Sign in failed: no user or session returned',
          status: 400,
        } as AuthError) as any,
      };
    }

    return {
      data: {
        user: data.user,
        session: data.session,
      },
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Sign out the current user
 * 
 * @returns Auth result indicating success or error
 * 
 * @example
 * ```ts
 * const { error } = await signOut();
 * ```
 */
export async function signOut(): Promise<AuthResult<void>> {
  try {
    const supabase = getBrowserClient();
    
    const { error } = await supabase.auth.signOut();

    if (error) {
      return {
        data: null,
        error: handleAuthError(error) as any,
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Sign in with OAuth provider
 * 
 * @param provider - OAuth provider (google, github)
 * @param redirectTo - Optional redirect URL (defaults to callback route)
 * @returns Auth result with redirect URL or error
 * 
 * @example
 * ```ts
 * const { data, error } = await signInWithOAuth('google');
 * if (data?.url) {
 *   window.location.href = data.url;
 * }
 * ```
 */
export async function signInWithOAuth(
  provider: OAuthProvider,
  redirectTo?: string
): Promise<AuthResult<{ url: string }>> {
  try {
    const supabase = getBrowserClient();
    
    const callbackUrl = redirectTo || `${window.location.origin}/auth/callback`;
    
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: callbackUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    if (error) {
      return {
        data: null,
        error: handleAuthError(error) as any,
      };
    }

    if (!data.url) {
      return {
        data: null,
        error: handleAuthError({
          message: 'OAuth sign in failed: no redirect URL returned',
          status: 400,
        } as AuthError) as any,
      };
    }

    return {
      data: { url: data.url },
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Request password reset email
 * 
 * @param email - User email address
 * @param redirectTo - Optional redirect URL for reset link
 * @returns Auth result indicating success or error
 * 
 * @example
 * ```ts
 * const { error } = await resetPassword('user@example.com');
 * ```
 */
export async function resetPassword(
  email: string,
  redirectTo?: string
): Promise<AuthResult<void>> {
  try {
    const supabase = getBrowserClient();
    
    const resetUrl = redirectTo || `${window.location.origin}/auth/reset-password`;
    
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: resetUrl,
    });

    if (error) {
      return {
        data: null,
        error: handleAuthError(error) as any,
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Get the current authenticated user
 * 
 * @returns User result with user or error
 * 
 * @example
 * ```ts
 * const { user, error } = await getCurrentUser();
 * ```
 */
export async function getCurrentUser(): Promise<UserResult> {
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
 * Get the current session
 * 
 * @returns Session result with session or error
 * 
 * @example
 * ```ts
 * const { session, error } = await getCurrentSession();
 * ```
 */
export async function getCurrentSession(): Promise<SessionResult> {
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
 * Update user password
 * 
 * @param newPassword - New password
 * @returns Auth result indicating success or error
 * 
 * @example
 * ```ts
 * const { error } = await updatePassword('newSecurePassword123');
 * ```
 */
export async function updatePassword(
  newPassword: string
): Promise<AuthResult<void>> {
  try {
    const supabase = getBrowserClient();
    
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      return {
        data: null,
        error: handleAuthError(error) as any,
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: handleAuthError(error as any) as any,
    };
  }
}

/**
 * Get user-friendly error message from auth error
 * 
 * @param error - Auth error
 * @returns User-friendly error message
 */
export function getAuthErrorMessage(error: unknown): string {
  return getErrorMessage(error);
}

