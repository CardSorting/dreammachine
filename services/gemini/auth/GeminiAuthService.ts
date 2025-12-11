/**
 * Gemini Auth Service
 * Handles authentication verification for Gemini service
 * Uses native Supabase auth for session management
 */

import { getClientUser } from '@/lib/supabase/auth/client';
import { getServerUser } from '@/lib/supabase/auth/server';
import { GeminiAuthError } from '../errors';
import type { User } from '@supabase/supabase-js';

/**
 * Verify authentication in client context
 * 
 * @returns Authenticated user
 * @throws {GeminiAuthError} If user is not authenticated
 */
export async function verifyClientAuth(): Promise<User> {
  const { user, error } = await getClientUser();

  if (error || !user) {
    throw new GeminiAuthError(
      'Authentication required to use Gemini service',
      error
    );
  }

  return user;
}

/**
 * Verify authentication in server context
 * 
 * @returns Authenticated user
 * @throws {GeminiAuthError} If user is not authenticated
 */
export async function verifyServerAuth(): Promise<User> {
  const { user, error } = await getServerUser();

  if (error || !user) {
    throw new GeminiAuthError(
      'Authentication required to use Gemini service',
      error
    );
  }

  return user;
}

/**
 * Get user ID from client context (optional)
 * Returns null if not authenticated
 */
export async function getClientUserId(): Promise<string | null> {
  const { user } = await getClientUser();
  return user?.id ?? null;
}

/**
 * Get user ID from server context (optional)
 * Returns null if not authenticated
 */
export async function getServerUserId(): Promise<string | null> {
  const { user } = await getServerUser();
  return user?.id ?? null;
}
