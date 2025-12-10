/**
 * Server-side authentication service
 * 
 * This service provides all server-side authentication operations
 * using the server Supabase client. All operations are designed
 * to work in Server Actions, Route Handlers, and Server Components.
 */

import { createClient } from '../../server';
import { getErrorMessage, handleAuthError, PermissionError } from '../../errors';
import { supabaseConfig } from '../../config';
import type { AuthResult, OAuthProvider } from '../../auth/types';
import type { User, Session, AuthError } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

/**
 * Sign up a new user with email and password (server-side)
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
    const supabase = await createClient();
    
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
        error: getErrorMessage(error),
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
      error: getErrorMessage(error),
    };
  }
}

/**
 * Sign in a user with email and password (server-side)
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
    const supabase = await createClient();
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return {
        data: null,
        error: getErrorMessage(error),
      };
    }

    revalidatePath('/', 'layout');
    
    return {
      data: {
        user: data.user!,
        session: data.session!,
      },
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Sign out the current user (server-side)
 * 
 * This function will redirect to home page after sign out.
 * 
 * @returns Never returns (redirects)
 * 
 * @example
 * ```ts
 * await signOut(); // Redirects to home
 * ```
 */
export async function signOut(): Promise<never> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return {
        error: getErrorMessage(error),
      } as never;
    }

    revalidatePath('/', 'layout');
    redirect('/');
  } catch (error) {
    return {
      error: getErrorMessage(error),
    } as never;
  }
}

/**
 * Sign in with OAuth provider (server-side)
 * 
 * @param provider - OAuth provider (google, github)
 * @returns Never returns (redirects to OAuth provider)
 * 
 * @example
 * ```ts
 * await signInWithOAuth('google'); // Redirects to OAuth provider
 * ```
 */
export async function signInWithOAuth(
  provider: OAuthProvider
): Promise<never> {
  try {
    const supabase = await createClient();
    
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${supabaseConfig.siteUrl}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    if (error) {
      return {
        error: getErrorMessage(error),
      } as never;
    }

    if (data.url) {
      redirect(data.url);
    }

    return {
      error: 'OAuth sign in failed: no redirect URL returned',
    } as never;
  } catch (error) {
    return {
      error: getErrorMessage(error),
    } as never;
  }
}

/**
 * Request password reset email (server-side)
 * 
 * @param email - User email address
 * @returns Auth result indicating success or error
 * 
 * @example
 * ```ts
 * const { error } = await resetPassword('user@example.com');
 * ```
 */
export async function resetPassword(
  email: string
): Promise<AuthResult<void>> {
  try {
    const supabase = await createClient();
    
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${supabaseConfig.siteUrl}/auth/reset-password`,
    });

    if (error) {
      return {
        data: null,
        error: getErrorMessage(error),
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: getErrorMessage(error),
    };
  }
}

/**
 * Exchange OAuth code for session (server-side)
 * 
 * This is typically called in the OAuth callback route handler.
 * 
 * @param code - OAuth authorization code
 * @returns Auth result indicating success or error
 * 
 * @example
 * ```ts
 * const { error } = await exchangeCodeForSession(code);
 * ```
 */
export async function exchangeCodeForSession(
  code: string
): Promise<AuthResult<void>> {
  try {
    const supabase = await createClient();
    
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return {
        data: null,
        error: getErrorMessage(error),
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: getErrorMessage(error),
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

