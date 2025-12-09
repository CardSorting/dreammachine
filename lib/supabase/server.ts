import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { AuthenticationError } from './errors';
import { createServerCookieHandler } from './auth/cookies';

/**
 * Create a Supabase server client with cookie-based session management
 * 
 * This function creates a new client instance per request to ensure
 * proper cookie handling in Next.js Server Components and Server Actions.
 * 
 * @returns Supabase client instance with session management
 * @throws {AuthenticationError} If configuration is invalid
 * 
 * @example
 * ```ts
 * const supabase = await createClient();
 * const { data: { user } } = await supabase.auth.getUser();
 * ```
 */
export async function createClient() {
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

