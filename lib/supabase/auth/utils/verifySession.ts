// Server-only module - build-time enforcement
import 'server-only';

import type { TypedSupabaseClient } from '../../shared/types';
import { sessionService, type VerifiedSession } from '../services/sessionService';

/**
 * Verify and ensure a valid session exists for database operations
 * 
 * This utility function delegates to the centralized session service to ensure
 * that auth.uid() will be available for RLS policies. It checks for a valid
 * session and attempts to refresh if needed using native Supabase methods.
 * 
 * ⚠️ NOTE: This is now a thin wrapper around the centralized session service.
 * The service provides better observability and error handling.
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
  // Delegate to centralized session service for better observability
  const verified: VerifiedSession = await sessionService.verifySession(
    client,
    userId
  );

  return {
    id: verified.userId,
    email: verified.email,
  };
}
