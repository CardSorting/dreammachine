/**
 * Core authentication operations
 * 
 * This module provides shared authentication operation logic that can be used
 * by both client and server implementations, following DRY principles.
 * 
 * These are pure functions that work with any Supabase client instance,
 * eliminating code duplication between client and server services.
 * 
 * ⚠️ IMPORTANT: This module must NOT import any client or server-specific code.
 * It only uses shared types and utilities to maintain proper decoupling.
 */

import type { 
  User, 
  Session, 
  AuthError,
  SupabaseClient 
} from '@supabase/supabase-js';
import type { AuthResult, OAuthProvider } from '../types';
import { preventClientServerMixing } from '../../shared/guards';

// Ensure this shared module doesn't accidentally import client/server code
preventClientServerMixing('auth/core/authOperations');

/**
 * Shared error normalization for consistent error handling
 * Preserves all Supabase AuthError properties
 */
export function normalizeAuthError(error: unknown): AuthError {
  // If it's already a proper AuthError, return it as-is
  if (error && typeof error === 'object' && 'message' in error && 'status' in error) {
    return error as AuthError;
  }
  
  // If it's an Error instance, try to extract message and status
  if (error instanceof Error) {
    // Check if it's a Supabase AuthError by looking for status property
    const errorObj = error as any;
    if (errorObj.status !== undefined) {
      return {
        message: error.message,
        status: errorObj.status,
        name: errorObj.name || error.name || 'AuthError',
      } as AuthError;
    }
    
    // For generic errors, create a proper AuthError structure
    return {
      message: error.message || 'Authentication failed',
      status: 500,
      name: error.name || 'AuthError',
    } as AuthError;
  }
  
  // Fallback for unknown error types
  return {
    message: 'Authentication failed',
    status: 500,
    name: 'AuthError',
  } as AuthError;
}

/**
 * Sign up a new user (shared implementation)
 */
export async function signUpOperation(
  supabase: SupabaseClient,
  email: string,
  password: string,
  fullName?: string
): Promise<AuthResult<{ user: User | null; session: Session | null }>> {
  try {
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
        error: normalizeAuthError(error),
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
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign in a user (shared implementation)
 */
export async function signInOperation(
  supabase: SupabaseClient,
  email: string,
  password: string
): Promise<AuthResult<{ user: User; session: Session }>> {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return {
        data: null,
        error: normalizeAuthError(error),
      };
    }

    if (!data.user || !data.session) {
      return {
        data: null,
        error: normalizeAuthError({
          message: 'Sign in failed: no user or session returned',
          status: 400,
        } as AuthError),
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
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign out the current user (shared implementation)
 * Uses global scope to ensure all sessions are cleared
 */
export async function signOutOperation(
  supabase: SupabaseClient
): Promise<AuthResult<void>> {
  try {
    // Use global scope to ensure all sessions are cleared across all tabs/devices
    const { error } = await supabase.auth.signOut({ scope: 'global' });

    if (error) {
      return {
        data: null,
        error: normalizeAuthError(error),
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign in with OAuth provider (shared implementation)
 */
export async function signInWithOAuthOperation(
  supabase: SupabaseClient,
  provider: OAuthProvider,
  redirectTo: string
): Promise<AuthResult<{ url: string }>> {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    if (error) {
      return {
        data: null,
        error: normalizeAuthError(error),
      };
    }

    if (!data.url) {
      return {
        data: null,
        error: normalizeAuthError({
          message: 'OAuth sign in failed: no redirect URL returned',
          status: 400,
        } as AuthError),
      };
    }

    return {
      data: { url: data.url },
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Request password reset (shared implementation)
 */
export async function resetPasswordOperation(
  supabase: SupabaseClient,
  email: string,
  redirectTo: string
): Promise<AuthResult<void>> {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      return {
        data: null,
        error: normalizeAuthError(error),
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Update user password (shared implementation)
 */
export async function updatePasswordOperation(
  supabase: SupabaseClient,
  newPassword: string
): Promise<AuthResult<void>> {
  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      return {
        data: null,
        error: normalizeAuthError(error),
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Exchange OAuth code for session (shared implementation)
 */
export async function exchangeCodeForSessionOperation(
  supabase: SupabaseClient,
  code: string
): Promise<AuthResult<void>> {
  try {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return {
        data: null,
        error: normalizeAuthError(error),
      };
    }

    return {
      data: undefined,
      error: null,
    };
  } catch (error) {
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}
