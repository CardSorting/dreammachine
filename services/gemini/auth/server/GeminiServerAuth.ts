/**
 * Gemini Server Auth Service
 * Handles authentication verification for Gemini service in server context
 * Uses native Supabase auth for session management
 * 
 * @module services/gemini/auth/server
 * @server-only This file should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Gemini server auth can only be used on the server');
}

import { getServerUser } from '@/lib/supabase/auth/server';
import { GeminiAuthError } from '../../errors';
import type { User } from '@supabase/supabase-js';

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
 * Get user ID from server context (optional)
 * Returns null if not authenticated
 */
export async function getServerUserId(): Promise<string | null> {
  const { user } = await getServerUser();
  return user?.id ?? null;
}
