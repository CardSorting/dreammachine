// Server-only module - build-time enforcement
import 'server-only';

import type { TypedSupabaseClient } from '../../shared/types';

/**
 * Verify and ensure a valid session exists for database operations
 * 
 * This utility function ensures that auth.uid() will be available for RLS policies.
 * It checks for a valid session and attempts to refresh if needed.
 * 
 * @param client - Supabase client instance
 * @param userId - Expected user ID (optional, for verification)
 * @returns User object if authenticated, throws error otherwise
 * @throws {Error} If no valid session exists
 * 
 * @example
 * ```ts
 * const supabase = await createClient();
 * const user = await verifySession(supabase, userId);
 * // Now auth.uid() will be available for RLS policies
 * ```
 */
export async function verifySession(
  client: TypedSupabaseClient,
  userId?: string
): Promise<{ id: string; email?: string }> {
  // First, try to get the user (this will auto-refresh if needed)
  const { data: { user }, error: getUserError } = await client.auth.getUser();

  if (getUserError) {
    console.error('[verifySession] Error getting user:', {
      message: getUserError.message,
      status: getUserError.status,
    });
    throw new Error(`Authentication failed: ${getUserError.message}`);
  }

  if (!user) {
    // Try to get session to see if it exists but wasn't loaded
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    
    if (sessionError) {
      console.error('[verifySession] Error getting session:', {
        message: sessionError.message,
        status: sessionError.status,
      });
    }

    if (!session) {
      console.error('[verifySession] No session found. Possible causes:');
      console.error('[verifySession] 1. User is not logged in');
      console.error('[verifySession] 2. Session cookies are missing or invalid');
      console.error('[verifySession] 3. Session has expired and refresh failed');
      console.error('[verifySession] 4. Server client is not properly configured with cookies');
      throw new Error('No authenticated session found. Please ensure you are logged in.');
    }

    // If we have a session but no user, something is wrong
    console.error('[verifySession] Session exists but user is null:', {
      sessionExists: !!session,
      sessionUserId: session.user?.id,
      sessionExpiresAt: session.expires_at,
    });
    throw new Error('Session exists but user is not available. Please try logging in again.');
  }

  // Verify user ID matches if provided
  if (userId && user.id !== userId) {
    console.error('[verifySession] User ID mismatch:', {
      authenticatedUserId: user.id,
      expectedUserId: userId,
    });
    throw new Error(`User ID mismatch: authenticated user (${user.id}) does not match expected user ID (${userId})`);
  }

  return {
    id: user.id,
    email: user.email,
  };
}
