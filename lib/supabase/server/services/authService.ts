/**
 * Server-side authentication service
 * 
 * This service provides all server-side authentication operations
 * using the server Supabase client. All operations use shared core
 * implementations to eliminate code duplication.
 * 
 * Best practices:
 * - Uses shared core operations (DRY principle)
 * - Consistent error handling
 * - Server-specific optimizations (revalidation, redirects)
 */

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
  const supabase = await createClient();
  return signUpOperation(supabase, email, password, fullName);
}

/**
 * Sign in a user with email and password (server-side)
 */
export async function signIn(
  email: string,
  password: string
): Promise<AuthResult<{ user: import('@supabase/supabase-js').User; session: import('@supabase/supabase-js').Session }>> {
  const supabase = await createClient();
  const result = await signInOperation(supabase, email, password);
  
  // Revalidate cache on successful sign in
  if (!result.error) {
    revalidatePath('/', 'layout');
  }
  
  return result;
}

/**
 * Sign out the current user (server-side)
 * Redirects to home page after sign out.
 */
export async function signOut(): Promise<never> {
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
  
  redirect('/');
}

/**
 * Sign in with OAuth provider (server-side)
 * Redirects to OAuth provider.
 */
export async function signInWithOAuth(
  provider: OAuthProvider
): Promise<never> {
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
  
  // Fallback error redirect
  const url = new URL('/auth', supabaseConfig.siteUrl);
  url.searchParams.set('mode', 'login');
  url.searchParams.set('error', 'OAuth sign in failed: no redirect URL returned');
  redirect(url.toString());
}

/**
 * Request password reset email (server-side)
 */
export async function resetPassword(
  email: string
): Promise<AuthResult<void>> {
  const supabase = await createClient();
  const redirectTo = `${supabaseConfig.siteUrl}/auth/reset-password`;
  return resetPasswordOperation(supabase, email, redirectTo);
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
  const supabase = await createClient();
  return exchangeCodeForSessionOperation(supabase, code);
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

