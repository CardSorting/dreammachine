// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Supabase server client can only be used on the server');
}

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { AuthenticationError, SupabaseError } from './errors';
import { createServerCookieHandler } from './auth/cookies';

/**
 * Create a Supabase server client with cookie-based session management
 * 
 * This function creates a new client instance per request to ensure
 * proper cookie handling in Next.js Server Components and Server Actions.
 * 
 * ⚠️ SERVER-ONLY: This function can only be used in server-side code.
 * Use @/lib/supabase/client for client-side code.
 * 
 * @returns Supabase client instance with session management
 * @throws {AuthenticationError} If configuration is invalid
 * @throws {SupabaseError} If called from client-side code
 * 
 * @example
 * ```ts
 * // In Server Component or Server Action
 * const supabase = await createClient();
 * const { data: { user } } = await supabase.auth.getUser();
 * ```
 */
export async function createClient() {
  // Runtime guard: prevent usage in client-side code
  if (typeof window !== 'undefined') {
    throw new SupabaseError(
      'Server Supabase client cannot be used in client-side code. ' +
      'Use @/lib/supabase/client instead.'
    );
  }

  const cookieStore = await cookies();

  try {
    return createServerClient<Database>(
      supabaseConfig.url,
      supabaseConfig.anonKey,
      {
        cookies: createServerCookieHandler(cookieStore),
      }
    );
  } catch (error) {
    const authError = error && typeof error === 'object' && 'status' in error 
      ? error as import('@supabase/supabase-js').AuthError 
      : undefined;
    throw new AuthenticationError(
      'Failed to create Supabase server client',
      undefined,
      authError
    );
  }
}

