/**
 * Gemini Client Auth Service
 * Handles authentication verification for Gemini service in client context
 * Uses native Supabase auth for session management
 * 
 * @module services/gemini/auth/client
 */

import { getClientUser } from '@/lib/supabase/auth/client';
import { GeminiAuthError } from '../../errors';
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
 * Get user ID from client context (optional)
 * Returns null if not authenticated
 */
export async function getClientUserId(): Promise<string | null> {
  const { user } = await getClientUser();
  return user?.id ?? null;
}
