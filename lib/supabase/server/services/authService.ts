/**
 * Server-side authentication service
 * 
 * This service provides all server-side authentication operations
 * using the server Supabase client. All operations use shared core
 * implementations to eliminate code duplication.
 * 
 * ⚠️ SERVER-ONLY: This module must only be used in server components,
 * route handlers, and server actions. Use client-side services for client components.
 * 
 * Best practices:
 * - Uses shared core operations (DRY principle)
 * - Consistent error handling
 * - Server-specific optimizations (revalidation, redirects)
 * - Runtime guards to prevent client-side usage
 */

import 'server-only';

import { createClient } from '../../server';
import { getErrorMessage } from '../../errors';
import { supabaseConfig } from '../../config';
import type { AuthResult, OAuthProvider } from '../../auth/types';
import {
  signUpOperation,
  signInOperation,
  signOutOperation,
  signInWithOAuthOperation,
  resetPasswordOperation,
  exchangeCodeForSessionOperation,
  normalizeAuthError,
} from '../../auth/core/authOperations';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

// Runtime guard: Ensure this is only used on the server
// This check runs at module load time to catch incorrect usage early
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'test') {
  // In test environment, we allow client-side usage for testing purposes
  // In production/development, we throw to prevent incorrect usage
  throw new Error(
    'Server auth service cannot be used on the client. Use @/lib/supabase/auth/services/authService instead.'
  );
}

/**
 * Consolidated authentication service for server-side operations
 * 
 * Uses shared core operations to eliminate code duplication (DRY principle).
 * All operations leverage native Supabase session management.
 */

/**
 * Sign up a new user with email and password (server-side)
 */
export async function signUp(
  email: string,
  password: string,
  fullName?: string
): Promise<AuthResult<{ user: import('@supabase/supabase-js').User | null; session: import('@supabase/supabase-js').Session | null }>> {
  try {
    const supabase = await createClient();
    return signUpOperation(supabase, email, password, fullName);
  } catch (error) {
    // Handle client creation failures (invalid config, etc.)
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign in a user with email and password (server-side)
 */
export async function signIn(
  email: string,
  password: string
): Promise<AuthResult<{ user: import('@supabase/supabase-js').User; session: import('@supabase/supabase-js').Session }>> {
  try {
    const supabase = await createClient();
    const result = await signInOperation(supabase, email, password);
    
    // Revalidate cache on successful sign in
    if (!result.error) {
      revalidatePath('/', 'layout');
    }
    
    return result;
  } catch (error) {
    // Handle client creation failures (invalid config, etc.)
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Sign out the current user (server-side)
 * Redirects to home page after sign out.
 */
export async function signOut(): Promise<never> {
  try {
    const supabase = await createClient();
    const result = await signOutOperation(supabase);
    
    // Revalidate cache and redirect
    revalidatePath('/', 'layout');
    
    if (result.error) {
      // On error, still redirect but log the error
      if (process.env.NODE_ENV === 'development') {
        console.error('[Server] Sign out error:', result.error);
      }
    }
  } catch (error) {
    // Handle client creation failures - still redirect
    if (process.env.NODE_ENV === 'development') {
      console.error('[Server] Sign out client creation error:', error);
    }
  }
  
  redirect('/');
}

/**
 * Sign in with OAuth provider (server-side)
 * Redirects to OAuth provider.
 */
export async function signInWithOAuth(
  provider: OAuthProvider
): Promise<never> {
  try {
    const supabase = await createClient();
    const redirectTo = `${supabaseConfig.siteUrl}/auth/callback`;
    const result = await signInWithOAuthOperation(supabase, provider, redirectTo);
    
    if (result.error) {
      // Redirect to auth page with error
      const url = new URL('/auth', supabaseConfig.siteUrl);
      url.searchParams.set('mode', 'login');
      url.searchParams.set('error', getErrorMessage(result.error));
      redirect(url.toString());
    }
    
    if (result.data?.url) {
      redirect(result.data.url);
    }
  } catch (error) {
    // Handle client creation failures
    if (process.env.NODE_ENV === 'development') {
      console.error('[Server] OAuth client creation error:', error);
    }
  }
  
  // Fallback error redirect
  const url = new URL('/auth', supabaseConfig.siteUrl);
  url.searchParams.set('mode', 'login');
  url.searchParams.set('error', 'OAuth sign in failed: configuration error');
  redirect(url.toString());
}

/**
 * Request password reset email (server-side)
 */
export async function resetPassword(
  email: string
): Promise<AuthResult<void>> {
  try {
    const supabase = await createClient();
    const redirectTo = `${supabaseConfig.siteUrl}/auth/reset-password`;
    return resetPasswordOperation(supabase, email, redirectTo);
  } catch (error) {
    // Handle client creation failures (invalid config, etc.)
    return {
      data: null,
      error: normalizeAuthError(error),
    };
  }
}

/**
 * Exchange OAuth code for session (server-side)
 * 
 * This is typically called in the OAuth callback route handler.
 * PKCE is handled automatically by @supabase/ssr.
 */
export async function exchangeCodeForSession(
  code: string
): Promise<AuthResult<void>> {
  try {
    const supabase = await createClient();
    return exchangeCodeForSessionOperation(supabase, code);
  } catch (error) {
    // Handle client creation failures (invalid config, etc.)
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
 * This ensures all auth error messages follow the same format across
 * client and server code.
 */
export function getAuthErrorMessage(error: unknown): string {
  return getErrorMessage(error);
}

