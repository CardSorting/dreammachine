import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from './types';
import { supabaseConfig } from './config';
import { SupabaseError } from './errors';

/**
 * Create a Supabase server client with cookie-based session management
 * 
 * This function creates a new client instance per request to ensure
 * proper cookie handling in Next.js Server Components and Server Actions.
 * 
 * @returns Supabase client instance with session management
 * @throws {SupabaseError} If configuration is invalid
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
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // The `setAll` method was called from a Server Component.
              // This can be ignored if you have middleware refreshing
              // user sessions.
            }
          },
        },
      }
    );
  } catch (error) {
    throw new SupabaseError(
      'Failed to create Supabase server client',
      undefined,
      error
    );
  }
}

