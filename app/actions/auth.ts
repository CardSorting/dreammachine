'use server';

/**
 * Server Actions for authentication
 * 
 * These actions use the server-side auth service for consistent
 * error handling and business logic.
 */

import * as authServerService from '@/lib/supabase/auth/services/authServerService';
import type { OAuthProvider } from '@/lib/supabase/auth/types';

/**
 * Sign up a new user
 * 
 * @param email - User email address
 * @param password - User password
 * @param fullName - Optional full name
 * @returns Auth result with user data or error
 */
export async function signUp(email: string, password: string, fullName?: string) {
  return authServerService.signUp(email, password, fullName);
}

/**
 * Sign in a user
 * 
 * @param email - User email address
 * @param password - User password
 * @returns Auth result with user data or error
 */
export async function signIn(email: string, password: string) {
  return authServerService.signIn(email, password);
}

/**
 * Sign out the current user
 * 
 * This will redirect to the home page after sign out.
 * 
 * @returns Never returns (redirects)
 */
export async function signOut(): Promise<never> {
  return authServerService.signOut();
}

/**
 * Sign in with OAuth provider
 * 
 * This will redirect to the OAuth provider.
 * 
 * @param provider - OAuth provider (google, github)
 * @returns Never returns (redirects)
 */
export async function signInWithOAuth(provider: OAuthProvider) {
  return authServerService.signInWithOAuth(provider);
}

/**
 * Request password reset email
 * 
 * @param email - User email address
 * @returns Auth result indicating success or error
 */
export async function resetPassword(email: string) {
  return authServerService.resetPassword(email);
}

