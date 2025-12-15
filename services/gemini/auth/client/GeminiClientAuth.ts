/**
 * Gemini Client Auth Service
 * Handles authentication verification for Gemini service in client context
 * Uses native Supabase auth for session management
 * 
 * @module services/gemini/auth/client
 */

'use client';

import { authClient } from '@/lib/neon/auth/client';
import { GeminiAuthError } from '../../errors';
import type { User } from 'better-auth/types';

/**
 * Verify authentication in client context
 * 
 * @returns Authenticated user
 * @throws {GeminiAuthError} If user is not authenticated
 */
export async function verifyClientAuth(): Promise<User> {
  const result = await authClient.auth.getSession();

  if (!result.data?.user) {
    throw new GeminiAuthError(
      'Authentication required to use Gemini service'
    );
  }

  return result.data.user as User;
}

/**
 * Get user ID from client context (optional)
 * Returns null if not authenticated
 */
export async function getClientUserId(): Promise<string | null> {
  const result = await authClient.auth.getSession();
  return result.data?.user?.id ?? null;
}
